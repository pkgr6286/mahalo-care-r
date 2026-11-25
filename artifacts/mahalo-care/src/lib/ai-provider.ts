/** Presentation labels only; historical provider metadata remains unchanged. */
export function aiProviderLabel(provider: string): string {
  if (provider === "openai") return "OpenAI";
  if (provider === "replit-openai") return "OpenAI (legacy connection)";
  if (!provider || provider.startsWith("deterministic")) return "Deterministic";
  return "AI provider";
}
