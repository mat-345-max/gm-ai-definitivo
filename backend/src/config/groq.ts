const readPositiveInt = (rawValue: string | undefined, fallbackValue: number) => {
  const parsed = Number.parseInt(String(rawValue || ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackValue;
};

export const groqApiKey = String(process.env.GROQ_API_KEY || "").trim();
export const groqModel = String(process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim();
export const groqChatUrl = String(process.env.GROQ_CHAT_URL || "https://api.groq.com/openai/v1/chat/completions").trim();
export const groqMaxTokens = readPositiveInt(process.env.GROQ_MAX_TOKENS, 700);
export const groqTimeoutMs = readPositiveInt(process.env.GROQ_TIMEOUT_MS, 18000);

