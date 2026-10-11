const {Router}=require("express");
const User=require('../models/user');
const Plan = require("../models/plan");
const { requireRole } = require("../middleware/authentication");
const { getAdminDashboardData } = require("../services/dashboard");
const { totalRevenue, monthlyRevenue, yearlyRevenue ,revenueByMethod,recentPayments} = require("../services/revenue");
const { assignMembership } = require("../services/membership");

const router=Router();
router.use(requireRole("OWNER"));

// ---- helpers ----
function back(res, key, message) {
    const query = new URLSearchParams({ [key]: message });
    return res.redirect(`/owner/admins?${query}`);
}

async function confirmOwnerPassword(req) {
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

router.get("/dashboard",async (req,res)=>{
    const gymId = req.user.gymId;
    const [dashboardData, revenue] = await Promise.all([
        getAdminDashboardData(gymId),
        totalRevenue(gymId),
    ]);
    res.render("ownerDashboard", { ...dashboardData, totalRevenue: revenue });
})

router.get("/admins",async (req,res)=>{
    const gymId=req.user.gymId;
    const [admins,members,plans] =await Promise.all([
    User.find({gymId,role:"ADMIN"})
        .select("name email phone membershipPlan membershipExpiry")
        .sort({name:1}),
    User.find({gymId,role:"MEMBER", isActive: true })
        .select("name email phone")
        .sort({ name: 1 }),
    Plan.find({ gymId, isActive: true }).sort({ durationDays: 1 }),    
    ]);

    res.render("manageAdmins",{
        admins,members,plans,
         success: req.query.success || null,
         error: req.query.error || null,
    });
});

router.get("/revenue",async (req,res)=>{
  const gymId=req.user.gymId;
  const total=await totalRevenue(gymId);
  const monthly =await monthlyRevenue(gymId,6);
  const yearly = await yearlyRevenue(gymId, 5);
  const byMethod = await revenueByMethod(gymId);
 const recent = await recentPayments(gymId, 10);

  res.render("ownerRevenue",{ total, monthly ,yearly,byMethod,recent })
})

router.post("/admins/:id/promote",async (req,res)=>{

    try {
        if (!(await confirmOwnerPassword(req))) return back(res, "error", "Wrong password");

        const r=await User.updateOne(
        {_id: req.params.id, gymId: req.user.gymId, role: "MEMBER"},
        {role: "ADMIN"}
    );
    res.redirect("/owner/admins?" + (r.modifiedCount ? "success=Promoted to admin" : "error=User not found"))
        
    } catch (error) {
        console.error(error);
        return back(res, "error", "Could not promote");
    }

})

router.post("/admins/:id/demote",async (req,res)=>{
    try {
         if (!(await confirmOwnerPassword(req))) return back(res, "error", "Wrong password");

         const r=await User.updateOne(
        {_id: req.params.id, gymId: req.user.gymId, role: "ADMIN"},
        {role: "MEMBER"}
    );
    res.redirect("/owner/admins?" + (r.modifiedCount ? "success=Admin demoted" : "error=Admin not found"))
        
    } catch (error) {
          console.error(error);
        return back(res, "error", "Could not demote");
    }

})

router.post("/admins/:id/membership",async (req,res)=>{
    try{
        const method = String(req.body.method || "").toUpperCase();

         if (method === "CASH" && !(await confirmOwnerPassword(req))) {
            return back(res, "error", "Wrong password");
        }

         const { member, plan } = await assignMembership({
            gymId: req.user.gymId,
            userId: req.params.id,
            targetRole: "ADMIN",
            planId: req.body.planId,
            method,
            recordedBy: req.user._id,
        });
        return back(res, "success", `${plan.name} saved for ${member.name}`);

    }catch(error){
          if (!error.status) console.error(error);
        return back(res, "error", error.status ? error.message : "Could not save membership");
    }
})


module.exports=router;