const router = require("express").Router();
const c = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimitMiddleware");
const optionalProtect = require("../middleware/optionalAuthMiddleware");

router.post("/register", authLimiter, c.register);
router.post("/login", authLimiter, c.login);
router.post("/forgot-password", authLimiter, c.forgotPassword);
router.post("/reset-password", authLimiter, c.resetPassword);
router.post("/logout", c.logout);
router.get("/me", optionalProtect, c.me);

module.exports = router;
