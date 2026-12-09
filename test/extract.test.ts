import { test } from "node:test";
import assert from "node:assert/strict";
import { proto, type WAMessage } from "baileys";
import { extract } from "../src/extract.js";

const key = { remoteJid: "g@g.us", id: "ABC", participant: "1@s.whatsapp.net" };
const names = (jid: string) => (jid === "2@s.whatsapp.net" ? "יואב" : undefined);
const msg = (message: proto.IMessage): WAMessage => ({ key, message }) as WAMessage;

test("plain text", () => {
  assert.deepEqual(extract(msg({ conversation: "שלום" }), names), {
    kind: "message",
    text: "שלום",
    quotedSender: null,
    quotedText: null,
  });
});

test("reply keeps the quoted text and sender", () => {
  const r = extract(
    msg({
      extendedTextMessage: {
        text: "מסכים",
        contextInfo: { participant: "2@s.whatsapp.net", quotedMessage: { conversation: "ניפגש מחר" } },
      },
    }),
    names,
  );
  assert.deepEqual(r, { kind: "message", text: "מסכים", quotedSender: "יואב", quotedText: "ניפגש מחר" });
});

test("media becomes a placeholder with caption", () => {
  const r = extract(msg({ imageMessage: { caption: "הנוף" } }), names);
  assert.equal(r.kind === "message" && r.text, "[תמונה] הנוף");
  const v = extract(msg({ audioMessage: { ptt: true } }), names);
  assert.equal(v.kind === "message" && v.text, "[הודעה קולית]");
});

test("delete and edit", () => {
  assert.deepEqual(
    extract(msg({ protocolMessage: { type: proto.Message.ProtocolMessage.Type.REVOKE, key: { id: "X" } } }), names),
    { kind: "delete", targetId: "X" },
  );
  assert.deepEqual(
    extract(
      msg({
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
          key: { id: "X" },
          editedMessage: { conversation: "תוקן" },
        },
      }),
      names,
    ),
    { kind: "edit", targetId: "X", text: "תוקן" },
  );
});

test("stickers and reactions are ignored", () => {
  assert.equal(extract(msg({ stickerMessage: {} }), names).kind, "ignore");
  assert.equal(extract(msg({ reactionMessage: { text: "👍" } }), names).kind, "ignore");
});
