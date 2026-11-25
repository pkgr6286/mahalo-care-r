import OpenAI from "openai";
import { AppError } from "./errors";

// Create only when live drafting is requested: the rest of the app works
// without an AI key. Never fall back to a hosted proxy or another credential.
export function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(503, "Live AI is not configured. Add OPENAI_API_KEY to the server's secrets. Deterministic test mode remains available.");
  }
  return new OpenAI({
    apiKey,
    baseURL: "https://api.openai.com/v1",
  });
}
