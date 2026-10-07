const {Router}=require("express");
const User=require('../models/user');
const { requireRole } = require("../middleware/authentication");

const router=Router();

router.get("/dashboard",requireRole("MEMBER"),(req,res)=>{
    const gymId=req.user.gymId;
    console.log(gymId)
    return res.render("memberDashboard")
})

module.exports=router