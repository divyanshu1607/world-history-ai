const router = require("express").Router();
const c = require("../controllers/authController");
const { authLimiter } = require("../middleware/rateLimitMiddleware");
const protect = require("../middleware/authMiddleware");
router.post("/register", authLimiter, c.register);
router.post("/login", authLimiter, c.login);
router.post("/logout", c.logout);
router.get("/me", protect, c.me);
module.exports = router;
