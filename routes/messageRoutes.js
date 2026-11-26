const router = require("express").Router();
const protect = require("../middleware/authMiddleware");
const c = require("../controllers/messageController");
router.use(protect);
router.get("/:conversationId", c.list);
router.delete("/:id", c.remove);
module.exports = router;
