import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCommand } from "../src/command.js";

const opts = { trigger: "!אמלק", defaultHours: 12, maxHours: 48 };

test("plain trigger uses the default hours", () => {
  assert.deepEqual(parseCommand("!אמלק", opts), { hours: 12, capped: false });
});

test("accepts a number with or without #", () => {
  assert.deepEqual(parseCommand("!אמלק 6", opts), { hours: 6, capped: false });
  assert.deepEqual(parseCommand("!אמלק #6", opts), { hours: 6, capped: false });
  assert.deepEqual(parseCommand("  !אמלק   # 3  ", opts), { hours: 3, capped: false });
  assert.deepEqual(parseCommand("!אמלק 1.5", opts), { hours: 1.5, capped: false });
});

test("caps at maxHours", () => {
  assert.deepEqual(parseCommand("!אמלק 100", opts), { hours: 48, capped: true });
});

test("ignores other messages", () => {
  assert.equal(parseCommand("מה זה !אמלק", opts), null);
  assert.equal(parseCommand("!אמלקו", opts), null);
  assert.equal(parseCommand("!אמלק שש", opts), null);
  assert.equal(parseCommand("hello", opts), null);
});
