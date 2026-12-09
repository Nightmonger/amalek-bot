import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveProvider } from "../src/providers/index.js";

test("explicit SUMMARY_PROVIDER wins", () => {
  assert.equal(resolveProvider({ SUMMARY_PROVIDER: "gemini", ANTHROPIC_API_KEY: "x" }), "gemini");
  assert.equal(resolveProvider({ SUMMARY_PROVIDER: "Claude" }), "claude");
});

test("falls back to whichever key is set", () => {
  assert.equal(resolveProvider({ GEMINI_API_KEY: "g" }), "gemini");
  assert.equal(resolveProvider({ ANTHROPIC_API_KEY: "a" }), "claude");
  assert.equal(resolveProvider({ ANTHROPIC_API_KEY: "a", GEMINI_API_KEY: "g" }), "claude");
});

test("errors on bad or missing config", () => {
  assert.throws(() => resolveProvider({ SUMMARY_PROVIDER: "openai" }));
  assert.throws(() => resolveProvider({}));
});
