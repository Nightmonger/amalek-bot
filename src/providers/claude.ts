import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, userPrompt } from "./prompt.js";
import type { Summarizer, SummaryInfo } from "./types.js";

export class ClaudeSummarizer implements Summarizer {
  readonly name: string;
  private client: Anthropic;

  constructor(private model: string) {
    this.name = `claude (${model})`;
    // Reads ANTHROPIC_API_KEY from the environment.
    this.client = new Anthropic();
  }

  async summarize(transcript: string, info: SummaryInfo): Promise<string> {
    const response = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt(transcript, info) }],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("Claude declined to summarize this conversation");
    }
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (!text) throw new Error("Claude returned an empty summary");
    return text;
  }
}
