const {Router}=require("express");
const User=require('../models/user');
const { requireRole } = require("../middleware/authentication");
const { getMemberDashboardData } = require("../services/dashboard");

const router=Router();

router.get("/dashboard",requireRole("MEMBER","ADMIN"),async (req,res)=>{
     const data = await getMemberDashboardData(req.user._id);
    return res.render("memberDashboard",data)
})

router.get("/payments",requireRole("MEMBER","ADMIN"),async (req,res)=>{
return res.render("payments")
})

module.exports=router