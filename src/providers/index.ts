import type { Config } from "../config.js";
import { ClaudeSummarizer } from "./claude.js";
import { GeminiSummarizer } from "./gemini.js";
import type { Summarizer } from "./types.js";

export type { Summarizer } from "./types.js";

export type Provider = "claude" | "gemini";

/**
 * Picks the provider: SUMMARY_PROVIDER if set, otherwise whichever API key is present
 * (Claude wins if both are).
 */
export function resolveProvider(env: NodeJS.ProcessEnv): Provider {
  const explicit = env.SUMMARY_PROVIDER?.trim().toLowerCase();
  if (explicit) {
    if (explicit === "claude" || explicit === "anthropic") return "claude";
    if (explicit === "gemini" || explicit === "google") return "gemini";
    throw new Error(`SUMMARY_PROVIDER must be "claude" or "gemini", got "${env.SUMMARY_PROVIDER}"`);
  }
  if (env.ANTHROPIC_API_KEY) return "claude";
  if (env.GEMINI_API_KEY) return "gemini";
  throw new Error("Set ANTHROPIC_API_KEY (Claude) or GEMINI_API_KEY (Gemini) in .env");
}

export function createSummarizer(config: Config, env: NodeJS.ProcessEnv = process.env): Summarizer {
  const provider = resolveProvider(env);
  if (provider === "claude") {
    if (!env.ANTHROPIC_API_KEY) throw new Error("SUMMARY_PROVIDER is claude but ANTHROPIC_API_KEY is not set");
    return new ClaudeSummarizer(config.claudeModel);
  }
  if (!env.GEMINI_API_KEY) throw new Error("SUMMARY_PROVIDER is gemini but GEMINI_API_KEY is not set");
  return new GeminiSummarizer(env.GEMINI_API_KEY, config.geminiModel);
}
