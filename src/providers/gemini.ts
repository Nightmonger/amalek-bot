import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT, userPrompt } from "./prompt.js";
import type { Summarizer, SummaryInfo } from "./types.js";

export class GeminiSummarizer implements Summarizer {
  readonly name: string;
  private client: GoogleGenAI;

  constructor(
    apiKey: string,
    private model: string,
  ) {
    this.name = `gemini (${model})`;
    this.client = new GoogleGenAI({ apiKey });
  }

  async summarize(transcript: string, info: SummaryInfo): Promise<string> {
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: userPrompt(transcript, info),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 4000,
      },
    });

    const blocked = response.promptFeedback?.blockReason;
    if (blocked) throw new Error(`Gemini blocked the request: ${blocked}`);
    const text = response.text?.trim();
    if (!text) {
      const reason = response.candidates?.[0]?.finishReason;
      throw new Error(`Gemini returned an empty summary${reason ? ` (finish reason: ${reason})` : ""}`);
    }
    return text;
  }
}
