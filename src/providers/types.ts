export type SummaryInfo = { hours: number; truncated: boolean };

export interface Summarizer {
  /** Human-readable name for logs, e.g. "claude (claude-opus-5-5)". */
  readonly name: string;
  summarize(transcript: string, info: SummaryInfo): Promise<string>;
}
