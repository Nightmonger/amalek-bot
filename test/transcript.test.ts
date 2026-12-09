import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTranscript } from "../src/transcript.js";
import type { StoredMessage } from "../src/db.js";

const base: Omit<StoredMessage, "id" | "text" | "timestamp"> = {
  groupId: "g@g.us",
  senderId: "1@s.whatsapp.net",
  senderName: "דנה",
  quotedSender: null,
  quotedText: null,
};

test("formats lines with time, sender and reply context", () => {
  const msgs: StoredMessage[] = [
    { ...base, id: "1", text: "נפגשים ב-8?", timestamp: 1765296000 },
    { ...base, id: "2", senderName: "יואב", text: "כן", timestamp: 1765296060, quotedSender: "דנה", quotedText: "נפגשים ב-8?" },
  ];
  const t = buildTranscript(msgs, { timeZone: "Asia/Jerusalem", maxChars: 10_000 });
  assert.equal(t.included, 2);
  assert.equal(t.truncated, false);
  const lines = t.text.split("\n");
  assert.match(lines[0]!, /דנה: נפגשים ב-8\?$/);
  assert.match(lines[1]!, /יואב \(בתגובה ל-דנה: "נפגשים ב-8\?"\): כן$/);
});

test("drops the oldest messages when over the size limit", () => {
  const msgs: StoredMessage[] = Array.from({ length: 50 }, (_, i) => ({
    ...base,
    id: String(i),
    text: `הודעה ${i}`.padEnd(40, "x"),
    timestamp: 1765296000 + i,
  }));
  const t = buildTranscript(msgs, { timeZone: "Asia/Jerusalem", maxChars: 700 });
  assert.equal(t.truncated, true);
  assert.ok(t.included < 50 && t.included > 0);
  assert.match(t.text, /הודעה 49/);
  assert.doesNotMatch(t.text, /הודעה 0x/);
});
