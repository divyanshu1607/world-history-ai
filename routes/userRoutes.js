const router = require("express").Router();
const protect = require("../middleware/authMiddleware");
const c = require("../controllers/userController");
router.use(protect);
router.get("/profile", c.profile);
router.put("/profile", c.updateProfile);
router.put("/change-password", c.changePassword);
module.exports = router;
