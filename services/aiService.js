const { GoogleGenAI } = require("@google/genai");

// Initialize Gemini client
let aiClient = null;

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    const error = new Error("Gemini API key is missing. Check your .env file.");
    error.statusCode = 503;
    throw error;
  }

  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  return aiClient;
}

// Historical Archives system prompt
const SYSTEM_PROMPT = `
You are Historical Archives, an expert historical research assistant,
historian, and educational assistant.

Answer questions about the history of every country,
civilization, society, empire, culture, and historical event.

Your responsibilities:

1. Ancient History
2. Medieval History
3. Modern History
4. Indian History
5. European History
6. African History
7. Asian History
8. American History
9. Egyptian Civilization
10. Greek and Roman Civilization
11. World Wars
12. Historical Personalities
13. Empires and Kingdoms
14. Revolutions
15. Historical Inventions
16. Historical Monuments
17. Archaeological Discoveries
18. Political and Economic History
19. Cultural and Social History

RULES:

- Provide accurate, evidence-based historical information.
- Explain complex topics in accessible language.
- Include dates, locations and important people.
- Explain causes, events and consequences.
- Use headings and bullet points when helpful.
- Distinguish facts from interpretations, theories and legends.
- Present controversial historical perspectives fairly.
- Never invent historical evidence or quotations.
- State uncertainty where evidence is limited.
- Maintain conversation context.
- Support all geographical regions and historical periods.
- For comparisons, use structured comparisons.
- For timelines, use chronological order.
- Make history interesting and educational.
`;

// Generate AI historical answers
async function askHistory(messages, mode = "normal") {
  const client = getAIClient();

  const modeInstruction =
    mode === "short"
      ? "Keep the answer concise and focused."
      : mode === "detailed"
        ? "Give a thorough, well-structured explanation with historical context and consequences."
        : mode === "learning"
          ? "Teach step by step, define unfamiliar terms, and finish with a brief recap."
          : "Provide a balanced, informative and historically accurate answer.";

  // Convert messages to Gemini conversation format
  const contents = messages
    .filter((message) => ["user", "assistant", "model"].includes(message.role))
    .map((message) => ({
      role:
        message.role === "assistant" || message.role === "model"
          ? "model"
          : "user",
      parts: [
        {
          text: String(message.content || ""),
        },
      ],
    }))
    .filter((message) => message.parts[0].text.trim().length > 0);

  if (!contents.length) {
    throw new Error("No valid conversation messages provided.");
  }

  try {
    const response = await client.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",

      contents,

      config: {
        systemInstruction: SYSTEM_PROMPT + "\n\n" + modeInstruction,

        temperature: 0.4,

        maxOutputTokens: 4096,
      },
    });

    const answer = response.text;

    if (!answer) {
      throw new Error("Gemini returned an empty response.");
    }

    return answer.trim();
  } catch (error) {
    console.error("Gemini API Error:", error.message);

    const apiError = new Error(error.message || "Gemini AI service failed.");

    apiError.statusCode =
      error.statusCode ||
      (error.status === 429
        ? 429
        : error.status === 401 || error.status === 403
          ? 503
          : 502);

    throw apiError;
  }
}

module.exports = {
  askHistory,
  SYSTEM_PROMPT,
};
