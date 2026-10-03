const { Router } = require("express");
const Gym = require('../models/gym');
const User = require('../models/user');
const { requireRole } = require("../middleware/authentication");

const router = Router();

const PLANS = { Monthly: 30, Quarterly: 90, Yearly: 365 };   // name: days

router.get("/signup", (req, res) => {
    return res.render("signup");
}) 

router.get("/dashboard",requireRole("ADMIN"),(req,res)=>{
    return res.render("adminDashboard")
})

router.get("/addmember",requireRole("ADMIN"),(req,res)=>{
    return res.render("addMember")
})

router.get("/members",requireRole("ADMIN"),async (req,res)=>{
    const members =await User.find({gymId:req.user.gymId, role:"MEMBER"})
         .select("-passord ,-salt")
         .sort({createdAt:-1});
    return res.render("members",{members, plans: Object.keys(PLANS)})
})

router.get("/gymprofile",requireRole("ADMIN"),(req,res)=>{
    return res.render("gymProfile")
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
         
        if(member) await Gym.deleteOne({_id:member._id});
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
     const days = PLANS[req.body.plan];
    if (!days) return res.status(400).send("Invalid plan");

     const member = await User.findOne({ _id: req.params.id, gymId: req.user.gymId, role: "MEMBER" });
    if (!member) return res.status(404).send("Member not found");

     const now = new Date();
    // renewing early starts from the old expiry, so no paid days are lost
    const start = member.membershipExpiry && member.membershipExpiry > now ? member.membershipExpiry : now;

     member.membershipPlan = req.body.plan;
    member.membershipExpiry = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
    await member.save();

     res.redirect("/gym/members");
})


module.exports = router;