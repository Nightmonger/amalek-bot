export type SummaryCommand = { hours: number; capped: boolean };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parses "!אמלק", "!אמלק 6", "!אמלק #6", "!אמלק 1.5".
 * Returns null when the text is not a summary command.
 */
export function parseCommand(
  text: string,
  opts: { trigger: string; defaultHours: number; maxHours: number },
): SummaryCommand | null {
  const pattern = new RegExp(`^\\s*${escapeRegExp(opts.trigger)}(?:\\s+#?\\s*(\\d+(?:[.,]\\d+)?))?\\s*$`, "u");
  const match = pattern.exec(text);
  if (!match) return null;
  let hours = match[1] ? Number(match[1].replace(",", ".")) : opts.defaultHours;
  if (!Number.isFinite(hours) || hours <= 0) hours = opts.defaultHours;
  const capped = hours > opts.maxHours;
  return { hours: capped ? opts.maxHours : hours, capped };
}
