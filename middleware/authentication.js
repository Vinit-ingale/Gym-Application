const { validateToken } = require("../services/authentication");
const User = require("../models/user");

function checkForAuthenticationCookie(cookieName){
    return async (req,res,next)=>{
        const tokenCookieValue=req.cookies[cookieName];
        if(!tokenCookieValue){
            return next()
        }

        try {
            const userPayLoad=validateToken(tokenCookieValue);
            const dbUser = await User.findById(userPayLoad._id).select("role gymId isActive");
            if (!dbUser || !dbUser.isActive) throw new Error("invalid session");
            userPayLoad.role = dbUser.role;
            userPayLoad.gymId = dbUser.gymId;
            req.user=userPayLoad
            res.locals.user = userPayLoad;
        } catch (error) {
             res.clearCookie(cookieName);
        }
            return next()
        
    }
} 

function requireRole(...roles) {
  return (req, res, next) => {
   if (!req.user) return res.redirect("/signin");
   if (!roles.includes(req.user.role)) return res.status(403).send("Forbidden");
     next();
  };
}


module.exports={
    checkForAuthenticationCookie,
    requireRole
}