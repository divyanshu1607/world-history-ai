const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { askHistory } = require("../services/aiService");
const { getOwnedConversation } = require("../services/chatService");

exports.send = async (req, res, next) => {
  let userMessage;
  try {
    const question = String(req.body.message || "").trim();
    let { conversationId, mode = "normal" } = req.body;
    if (!question) return res.status(400).json({ message: "Please enter a question." });
    if (question.length > 10000) return res.status(400).json({ message: "Question is too long (10,000 characters maximum)." });
    if (!["normal", "short", "detailed", "learning"].includes(mode)) mode = "normal";
    let conversation;
    if (conversationId) conversation = await getOwnedConversation(conversationId, req.user._id);
    else conversation = await Conversation.create({ userId: req.user._id, title: question.slice(0, 55) + (question.length > 55 ? "…" : "") });

    userMessage = await Message.create({ conversationId: conversation._id, userId: req.user._id, role: "user", content: question });
    const history = await Message.find({ conversationId: conversation._id, userId: req.user._id, _id: { $ne: userMessage._id } })
      .sort({ createdAt: -1 }).limit(16).lean();
    history.reverse();
    const messages = history.map(m => ({ role: m.role, content: m.content }));
    messages.push({ role: "user", content: question });
    const answer = await askHistory(messages, mode);
    const assistantMessage = await Message.create({
      conversationId: conversation._id, userId: req.user._id, role: "assistant", content: answer,
      metadata: { model: process.env.GEMINI_MODEL || "gemini-2.5-flash", mode }
    });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    res.json({ conversationId: conversation._id, conversation, userMessage, assistantMessage });
  } catch (e) {
    // Keep the user's question saved if the AI provider fails, so it is not lost.
    if (userMessage) e.message = `${e.message} Your question was saved; you can retry it.`;
    next(e);
  }
};

exports.timeline = async (req, res, next) => {
  try {
    const topic = String(req.body.topic || "").trim();
    if (!topic) return res.status(400).json({ message: "Enter a historical topic." });
    const answer = await askHistory([{ role: "user", content: `Create a chronological historical timeline for: ${topic}. Include dates, event descriptions, and note uncertain dates.` }], "detailed");
    res.json({ answer });
  } catch (e) { next(e); }
};
exports.compare = async (req, res, next) => {
  try {
    const { first, second } = req.body;
    if (!first || !second) return res.status(400).json({ message: "Enter both subjects to compare." });
    const answer = await askHistory([{ role: "user", content: `Compare ${String(first).slice(0,200)} and ${String(second).slice(0,200)} in a clear table. Compare period, geography, government, society, economy, achievements, and legacy where applicable.` }], "detailed");
    res.json({ answer });
  } catch (e) { next(e); }
};
exports.quiz = async (req, res, next) => {
  try {
    const topic = String(req.body.topic || "").trim();
    if (!topic) return res.status(400).json({ message: "Enter a quiz topic." });
    const answer = await askHistory([{ role: "user", content: `Create 5 multiple-choice history quiz questions about ${topic}. Give four options (A-D), mark the correct answer after each question, and add a one-sentence explanation.` }], "normal");
    res.json({ answer });
  } catch (e) { next(e); }
};
