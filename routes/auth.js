const { Router } = require("express");
const User = require("../models/user");
const { createTokenForUser } = require("../services/authentication");

const router = Router();

router.get("/signin", (req, res) => {
    res.render('signin');
})

router.post("/signin", async (req, res) => {
    try {
        const email = String(req.body.email ?? "").trim().toLowerCase();
        const password = String(req.body.password ?? "");

        const user = await User.matchPassword(email, password);
        const token = createTokenForUser(user);

        res.cookie("token", token)

        if (user.role === "ADMIN") {
            console.log(req.body.gymId)
            return res.redirect("/gym/dashboard");
        } else if (user.role === "OWNER") {
            console.log(req.body.gymId)
            return res.redirect("/owner/dashboard");
        } else {
            console.log(req.body.gymId)
            return res.redirect("/member/dashboard");
        }

    } catch (error) {
        return res.status(401).render("signin", { error: "Invalid email or password" })
    }
});

router.get("/logout", (req, res) => {
    res.clearCookie("token");
    return res.redirect("/signin");
});


module.exports = router;