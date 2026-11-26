const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { getOwnedConversation } = require("../services/chatService");

exports.list = async (req, res, next) => {
  try {
    const items = await Conversation.find({ userId: req.user._id }).sort({ lastMessageAt: -1 }).limit(100).lean();
    res.json({ conversations: items });
  } catch (e) { next(e); }
};
exports.create = async (req, res, next) => {
  try {
    const conversation = await Conversation.create({ userId: req.user._id, title: "New conversation" });
    res.status(201).json({ conversation });
  } catch (e) { next(e); }
};
exports.get = async (req, res, next) => {
  try {
    const conversation = await getOwnedConversation(req.params.id, req.user._id);
    const messages = await Message.find({ conversationId: conversation._id, userId: req.user._id }).sort({ createdAt: 1 }).lean();
    res.json({ conversation, messages });
  } catch (e) { next(e); }
};
exports.rename = async (req, res, next) => {
  try {
    const title = String(req.body.title || "").trim().slice(0, 120);
    if (!title) return res.status(400).json({ message: "A conversation title is required." });
    const conversation = await getOwnedConversation(req.params.id, req.user._id);
    conversation.title = title;
    await conversation.save();
    res.json({ conversation });
  } catch (e) { next(e); }
};
exports.remove = async (req, res, next) => {
  try {
    const conversation = await getOwnedConversation(req.params.id, req.user._id);
    await Message.deleteMany({ conversationId: conversation._id, userId: req.user._id });
    await conversation.deleteOne();
    res.json({ message: "Conversation deleted." });
  } catch (e) { next(e); }
};
