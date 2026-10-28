const { Router } = require("express");

const Gym = require('../models/gym');
const User = require('../models/user');
const Plan = require('../models/plan');
const Payment = require("../models/payment");


const { Types } = require("mongoose");
const { requireRole } = require("../middleware/authentication");

const { getAdminDashboardData } = require("../services/dashboard");
const {assignMembership, PAYMENT_METHODS}=require("../services/membership")

const router = Router();

router.get("/signup", (req, res) => {
    return res.render("signup");
})

router.get("/dashboard", requireRole("ADMIN", "OWNER"), async (req, res) => {
    res.render("adminDashboard", await getAdminDashboardData(req.user.gymId))
})

router.get("/addmember", requireRole("ADMIN", "OWNER"), (req, res) => {
    return res.render("addMember")
})

router.get("/members", requireRole("ADMIN", "OWNER"), async (req, res) => {
    const plans = await Plan.find({ gymId: req.user.gymId, isActive: true }).sort({ durationDays: 1 });
    const members = await User.find({ gymId: req.user.gymId, role: "MEMBER" })
        .select("-password -salt")
        .sort({ createdAt: -1 });
    return res.render("members", { members, plans, success: req.query.success || null })
})

router.get("/gymprofile", requireRole("ADMIN", "OWNER"), async (req, res) => {
    const gymId = await req.user.gymId;
    console.log(gymId)
    const gym = await Gym.findById(gymId)
        .select("-password -salt");

    const activeMembers = await User.countDocuments({
        gymId: gym._id,
        role: "MEMBER",
        membershipExpiry: { $gt: new Date() }
    });

    return res.render("gymProfile", {
        activeMembers,
        gymName: gym.name,
        ownerName: gym.ownerName,
        contactEmail: gym.contactEmail,
        phone: gym.phone,
        subscriptionPlan: gym.subscriptionPlan,
        subscriptionStatus: gym.subscriptionStatus,
        address: gym.address,
        success: req.query.success || null,
        error: req.query.error || null
    })
})

router.get("/plans", requireRole("ADMIN", "OWNER"), async (req, res) => {
    const plans = await Plan.find({ gymId: req.user.gymId }).sort({ isActive: -1, durationDays: 1 });
    res.render("plans", { plans });
})

router.post("/signup", async (req, res) => {
    const { name, gymOwnerName, ownerName, contactEmail, phone, ownerEmail, ownerPassword, ownerPhone, address } = req.body;

    let gym;
    try {
        gym = await Gym.create({
            name,
            ownerName: gymOwnerName,
            contactEmail,
            phone,
            address,
            subscriptionStatus: "TRIAL",
            subscriptionExpiry: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) //14  days
        });

        await User.create({
            gymId: gym._id,
            name: ownerName,
            email: ownerEmail,
            phone: ownerPhone,
            password: ownerPassword,
            role: "OWNER"
        })
        return res.redirect("/signin");
    } catch (err) {
        console.error(err);

        if (gym) await Gym.deleteOne({ _id: gym._id });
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

router.post("/addmember", requireRole("ADMIN", "OWNER"), async (req, res) => {
    const { name, email, phone, password, } = req.body;
    console.log(req.user.gymId)
    let member;
    try {
        member = await User.create({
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

        if (member) await User.deleteOne({ _id: member._id });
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


// function 
async function renderMembersWithError(req, res, status, error) {
    const [plans, members] = await Promise.all([
        Plan.find({ gymId: req.user.gymId, isActive: true }).sort({ durationDays: 1 }),
        User.find({ gymId: req.user.gymId, role: "MEMBER" }).select("-password -salt").sort({ createdAt: -1 }),
    ]);
    return res.status(status).render("members", { members, plans, error });
}

async function passwordIsValid(req) {
    const email = String(req.user.email ?? "").trim().toLowerCase();
    const password = String(req.body.password ?? "");
    if (!password) return false;
    try {
        await User.matchPassword(email, password);
        return true;
    } catch {
        return false;
    }
}
// ended ,later put it n another file 


router.post("/members/:id/membership", requireRole("ADMIN", "OWNER"), async (req, res) => {

    try {
          const method = String(req.body.method || "").toUpperCase();
        if (!PAYMENT_METHODS.includes(method)) return res.status(400).send("Choose a payment method");

        if (!(await passwordIsValid(req))) {
            return renderMembersWithError(req, res, 401, "Invalid email or password");
        }
        await assignMembership({
            gymId: req.user.gymId,
            userId: req.params.id,
            targetRole: "MEMBER",
            planId: req.body.planId,
            method,
            recordedBy: req.user._id,
        });

        return res.redirect("/gym/members?success=Membership%20renewed%20successfully");
    } catch (error) {
        if (error.status) return res.status(error.status).send(error.message);
        console.error(error);
        return res.status(500).send("Could not save membership");
    }
});

router.post("/plans", requireRole("ADMIN", "OWNER"), async (req, res) => {
    try {
        await Plan.create({
            gymId: req.user.gymId,
            name: req.body.name,
            durationDays: Number(req.body.durationDays),
            price: Number(req.body.price)
        });
        res.redirect("/gym/plans");
    } catch (error) {
        console.error(error);
        const plans = await Plan.find({ gymId: req.user.gymId }).sort({ isActive: -1, durationDays: 1 });
        res.status(400).render("plans", { plans, error: "Check the plan details and try again." });
    }
})

router.post("/plans/:id/toggle", requireRole("ADMIN", "OWNER"), async (req, res) => {
    const plan = await Plan.findOne({ _id: req.params.id, gymId: req.user.gymId });
    if (plan) {
        plan.isActive = !plan.isActive;
        await plan.save();
    }
    res.redirect("/gym/plans");
});

router.post("/gymprofile", requireRole("ADMIN", "OWNER"), async (req, res) => {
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

router.post("/members/:id/delete", requireRole("OWNER"), async (req, res) => {
    try {
        if (!(await passwordIsValid(req))) {
            return renderMembersWithError(req, res, 401, "Invalid email or password");
        }

        await User.deleteOne(
            { _id: req.params.id, gymId: req.user.gymId, role: "MEMBER" }
        );
        return res.redirect("/gym/members");
    } catch (error) {
        console.error(error);
        return res.status(500).send("Could not delete member");
    }

})


module.exports = router;