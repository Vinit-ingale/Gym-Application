const {Router}=require("express");
const User=require('../models/user');
const { requireRole } = require("../middleware/authentication");
const { getAdminDashboardData } = require("../services/dashboard");
const { totalRevenue, monthlyRevenue, yearlyRevenue ,revenueByMethod,recentPayments} = require("../services/revenue");

const router=Router();
router.use(requireRole("OWNER"));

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
    const [admins,members] =await Promise.all([
    User.find({gymId,role:"ADMIN"}).select("name email phone"),
      User.find({gymId,role:"MEMBER"}).select("name email phone").sort({ name: 1 }),
    ]);

    res.render("manageAdmins",{
        admins,members,
         success: req.query.success || null,
         error: req.query.error || null,
    })
})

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
    const r=await User.updateOne(
        {_id: req.params.id, gymId: req.user.gymId, role: "MEMBER"},
        {role: "ADMIN"}
    );
    res.redirect("/owner/admins?" + (r.modifiedCount ? "success=Promoted to admin" : "error=User not found"))
})
router.post("/admins/:id/demote",async (req,res)=>{
    const r=await User.updateOne(
        {_id: req.params.id, gymId: req.user.gymId, role: "ADMIN"},
        {role: "MEMBER"}
    );
    res.redirect("/owner/admins?" + (r.modifiedCount ? "success=Admin demoted" : "error=Admin not found"))
})


module.exports=router;