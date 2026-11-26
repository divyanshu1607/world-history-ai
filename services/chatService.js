const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

async function getOwnedConversation(conversationId, userId) {
  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) {
    const err = new Error("Conversation not found.");
    err.statusCode = 404;
    throw err;
  }
  return conversation;
}
async function saveMessage(conversationId, userId, role, content, metadata = {}) {
  return Message.create({ conversationId, userId, role, content, metadata });
}
module.exports = { getOwnedConversation, saveMessage };
