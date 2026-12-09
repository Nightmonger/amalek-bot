function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive number, got "${raw}"`);
  }
  return value;
}

export const config = {
  /** Folder for the SQLite databases (WhatsApp session + stored messages). */
  dataDir: process.env.DATA_DIR ?? "./data",
  /** Optional: phone number (digits only, with country code) to link with a pairing code instead of a QR. */
  pairingPhone: process.env.PAIRING_PHONE?.replace(/\D/g, "") || undefined,
  /** The trigger word. Messages like "!אמלק 6" ask for a summary. */
  trigger: process.env.TRIGGER ?? "!אמלק",
  defaultHours: num("DEFAULT_HOURS", 12),
  maxHours: num("MAX_HOURS", 48),
  /** Minimum seconds between two summaries in the same group. */
  cooldownSeconds: num("COOLDOWN_SECONDS", 120),
  /** Messages older than this are deleted from the database. */
  retentionHours: num("RETENTION_HOURS", 72),
  claudeModel: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  /** "gemini-flash-latest" always points at Google's newest Flash model. */
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-flash-latest",
  /** Time zone used to show message times to Claude. */
  timeZone: process.env.TIME_ZONE ?? "Asia/Jerusalem",
  /** Upper bound on transcript size sent to Claude, in characters. */
  maxTranscriptChars: num("MAX_TRANSCRIPT_CHARS", 300_000),
  logLevel: process.env.LOG_LEVEL ?? "info",
};

export type Config = typeof config;
