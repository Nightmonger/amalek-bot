import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MessageStore } from "../src/db.js";

test("stores, edits, deletes, queries by time and purges", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amalek-"));
  const store = new MessageStore(dir);
  const m = (id: string, ts: number, groupId = "g") => ({
    id, groupId, senderId: "s", senderName: "n", timestamp: ts, text: `t${id}`, quotedSender: null, quotedText: null,
  });
  store.add(m("1", 100));
  store.add(m("2", 200));
  store.add(m("3", 300));
  store.add(m("4", 300, "other"));
  store.edit("g", "2", "edited");
  store.remove("g", "3");
  assert.deepEqual(store.since("g", 150).map((x) => x.text), ["edited"]);
  assert.equal(store.since("g", 0).length, 2);
  assert.equal(store.purgeOlderThan(150), 1);
  assert.equal(store.since("g", 0).length, 1);
  store.close();
  fs.rmSync(dir, { recursive: true });
});
