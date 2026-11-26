const OpenAI = require("openai");
let client;
function getAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    const err = new Error("AI is not configured. Add OPENAI_API_KEY to your .env file.");
    err.statusCode = 503;
    throw err;
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}
module.exports = { getAIClient };
