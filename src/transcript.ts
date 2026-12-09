import type { StoredMessage } from "./db.js";

export function formatTime(unix: number, timeZone: string): string {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(unix * 1000));
}

/**
 * Builds the plain-text transcript sent to Claude. If it is longer than `maxChars`,
 * the oldest messages are dropped and `truncated` is set.
 */
export function buildTranscript(
  messages: StoredMessage[],
  opts: { timeZone: string; maxChars: number },
): { text: string; included: number; truncated: boolean } {
  const lines = messages.map((m) => {
    const reply = m.quotedText ? ` (בתגובה ל${m.quotedSender ? `-${m.quotedSender}` : "הודעה"}: "${m.quotedText.replace(/\s+/g, " ")}")` : "";
    return `[${formatTime(m.timestamp, opts.timeZone)}] ${m.senderName}${reply}: ${m.text}`;
  });

  const kept: string[] = [];
  let size = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (size + line.length + 1 > opts.maxChars && kept.length > 0) break;
    kept.push(line);
    size += line.length + 1;
  }
  kept.reverse();
  return { text: kept.join("\n"), included: kept.length, truncated: kept.length < lines.length };
}
