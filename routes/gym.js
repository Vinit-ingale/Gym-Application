const { Router } = require("express");
const Gym = require('../models/gym');
const User = require('../models/user');
const { Types } = require("mongoose");
const { requireRole } = require("../middleware/authentication");
const Plan=require('../models/plan')

const router = Router();

router.get("/signup", (req, res) => {
    return res.render("signup");
}) 

router.get("/dashboard",requireRole("ADMIN"),async (req,res)=>{
    const gymId = req.user.gymId;
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const base = { gymId, role: "MEMBER" };

     const [gym, total, active, expiringSoon, expired, noPlan, expiringList, recentMembers, plans] =
        await Promise.all([
            Gym.findById(gymId),
            User.countDocuments(base),
            User.countDocuments({ ...base, membershipExpiry: { $gt: now } }),
            User.countDocuments({ ...base, membershipExpiry: { $gt: now, $lte: in7Days } }),
            User.countDocuments({ ...base, membershipExpiry: { $lte: now } }),
            User.countDocuments({ ...base, membershipExpiry: null }),
            User.find({ ...base, membershipExpiry: { $gt: now, $lte: in7Days } })
                .select("name phone membershipPlan membershipExpiry")
                .sort({ membershipExpiry: 1 }).limit(8),
            User.find(base).select("name membershipPlan createdAt")
                .sort({ createdAt: -1 }).limit(5),
            Plan.find({ gymId, isActive: true }).sort({ durationDays: 1 }),
        ]);

          // members per plan (for the plan breakdown card)
    const planCounts = await User.aggregate([
        { $match: { gymId: new Types.ObjectId(gymId), role: "MEMBER", membershipExpiry: { $gt: now } } },
        { $group: { _id: "$membershipPlan", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]);

    return res.render("adminDashboard",{
        gymName:gym?.name,
        gym,
        stats:{total,active,expiringSoon, expired, noPlan},
         expiringList,
        recentMembers,
        planCounts,
        planCount: plans.length,
    })
})

router.get("/addmember",requireRole("ADMIN"),(req,res)=>{
    return res.render("addMember")
})

router.get("/members",requireRole("ADMIN"),async (req,res)=>{
    const plans = await Plan.find({ gymId: req.user.gymId, isActive: true }).sort({ durationDays: 1 });
    const members =await User.find({gymId:req.user.gymId, role:"MEMBER"})
         .select("-password -salt")
         .sort({createdAt:-1});
    return res.render("members",{members,plans})
})

router.get("/gymprofile",requireRole("ADMIN"),async (req,res)=>{
    const gymId=await req.user.gymId;
     console.log(gymId)
    const gym = await Gym.findById(gymId)
    .select("-password -salt");

    const activeMembers = await User.countDocuments({
    gymId: gym._id,
    role: "MEMBER",
    membershipExpiry: { $gt: new Date() }
  });

    return res.render("gymProfile",{
        activeMembers,
        gymName:gym.name,
        ownerName:gym.ownerName,
        contactEmail:gym.contactEmail,
        phone: gym.phone,
        subscriptionPlan:gym.subscriptionPlan,
        subscriptionStatus:gym.subscriptionStatus,
        address:gym.address,
         success: req.query.success || null,
    error: req.query.error || null
    })
})

router.get("/plans",requireRole("ADMIN"),async (req,res)=>{
    const plans = await Plan.find({ gymId: req.user.gymId }).sort({ isActive: -1, durationDays: 1 });
    res.render("plans", { plans });
})

router.post("/signup", async (req, res) => {
    const { name, ownerName, contactEmail, phone, adminName, adminEmail, adminPassword, adminPhone, address, } = req.body;

    let gym;
    try {
         gym = await Gym.create({
            name,
            ownerName,
            contactEmail,
            phone,
            address,
            subscriptionStatus: "TRIAL",
            subscriptionExpiry: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) //14  days
        });

        const admin = await User.create({
            gymId: gym._id,
            name: adminName,
            email: adminEmail,
            phone: adminPhone,
            password: adminPassword,
            role: "ADMIN"
        })
        return res.redirect("/signin");
    } catch (err) {
        console.error(err);

        if(gym) await Gym.deleteOne({_id:gym._id});
          const duplicate = err.code === 11000; // Mongo duplicate key (email/phone already used)
            return res
            .status(duplicate ? 409 : 500)
            .render("signup", {
                error: duplicate
                    ? "That email or phone is already registered."
                    : "Signup failed. Please try again.",
            });
    }
});

router.post("/addmember" ,requireRole("ADMIN"), async (req,res)=>{
    const { name, email, phone, password, } = req.body;
        console.log(req.user.gymId)
   let member;
    try {
        member=  await User.create({
            gymId: req.user.gymId,
            name,
            email,
            phone,
            password,
            role: "MEMBER"
        })

        console.log(member)
        res.redirect('/gym/members')
     
    } catch (error) {
         console.error(error);
         
        if(member) await User.deleteOne({_id:member._id});
          const duplicate = error.code === 11000; // Mongo duplicate key (email/phone already used)
            return res
            .status(duplicate ? 409 : 500)
            .render("addMember", {
                error: duplicate
                    ? "That email or phone is already registered."
                    : "Signup failed. Please try again.",
            });
    }
})

router.post("/members/:id/membership",requireRole("ADMIN"),async (req,res)=>{
    const plan = await Plan.findOne({ _id: req.body.planId, gymId: req.user.gymId, isActive: true });
    if (!plan) return res.status(400).send("Invalid plan");

     const member = await User.findOne({ _id: req.params.id, gymId: req.user.gymId, role: "MEMBER" });
    if (!member) return res.status(404).send("Member not found");

     const now = new Date();
    // renewing early starts from the old expiry, so no paid days are lost
    const start = member.membershipExpiry && member.membershipExpiry > now ? member.membershipExpiry : now;

     member.membershipPlan = plan.name;
    member.membershipExpiry = new Date(start.getTime() + plan.durationDays  * 24 * 60 * 60 * 1000);
    await member.save();

     res.redirect("/gym/members");
})

router.post("/plans",requireRole("ADMIN"),async (req,res)=>{
    try {
        await Plan.create({
            gymId: req.user.gymId,
            name: req.body.name,
            durationDays: Number(req.body.durationDays),
            price: Number(req.body.price)
        });
        res.redirect("/gym/plans");
    }catch(error){
         console.error(error);
        const plans = await Plan.find({ gymId: req.user.gymId }).sort({ isActive: -1, durationDays: 1 });
        res.status(400).render("plans", { plans, error: "Check the plan details and try again." });
    }
})

router.post("/plans/:id/toggle", requireRole("ADMIN"), async (req, res) => {
    const plan = await Plan.findOne({ _id: req.params.id, gymId: req.user.gymId });
    if (plan) {
        plan.isActive = !plan.isActive;
        await plan.save();
    }
    res.redirect("/gym/plans");
});

router.post("/gymprofile",requireRole("ADMIN"), async (req,res)=>{
  try {
    const { ownerName, contactEmail, phone, address } = req.body;

      if (!ownerName?.trim() || !contactEmail?.trim() || !phone?.trim() || !address?.trim()) {
            return res.redirect("/gym/gymprofile?error=All fields are required");
        }

     await Gym.findByIdAndUpdate(
            req.user.gymId,
            {
                ownerName: ownerName.trim(),
                contactEmail: contactEmail.trim().toLowerCase(),
                phone: phone.trim(),
                address: address.trim()
            },
            { runValidators: true }
        );

          return res.redirect("/gym/gymprofile?success=Profile updated successfully");
    } catch (err) {
        console.error(err);
        const msg = err.code === 11000
            ? "That email or phone is already in use"
            : "Could not update profile";
        return res.redirect("/gym/gymprofile?error=" + encodeURIComponent(msg));
    }

});


module.exports = router;