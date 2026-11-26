const Message = require("../models/Message");
const { getOwnedConversation } = require("../services/chatService");
exports.list = async (req, res, next) => {
  try {
    await getOwnedConversation(req.params.conversationId, req.user._id);
    const messages = await Message.find({ conversationId: req.params.conversationId, userId: req.user._id }).sort({ createdAt: 1 }).lean();
    res.json({ messages });
  } catch (e) { next(e); }
};
exports.remove = async (req, res, next) => {
  try {
    const message = await Message.findOne({ _id: req.params.id, userId: req.user._id });
    if (!message) return res.status(404).json({ message: "Message not found." });
    await message.deleteOne();
    res.json({ message: "Message deleted." });
  } catch (e) { next(e); }
};
