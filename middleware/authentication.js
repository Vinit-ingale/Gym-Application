const { validateToken } = require("../services/authentication");

function checkForAuthenticationCookie(cookieName){
    return (req,res,next)=>{
        const tokenCookieValue=req.cookies[cookieName];
        if(!tokenCookieValue){
            return next()
        }

        try {
            const userPayLoad=validateToken(tokenCookieValue);
            req.user=userPayLoad
            res.locals.user = userPayLoad;
        } catch (error) {}
            return next()
        
    }
} 

function requireRole(role) {
  return (req, res, next) => {
   if (!req.user) return res.redirect("/signin");
   if (req.user.role !== role) return res.status(403).send("Forbidden");
     next();
  };
}


module.exports={
    checkForAuthenticationCookie,
    requireRole
}