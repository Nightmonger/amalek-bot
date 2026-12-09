import { normalizeMessageContent, proto, type WAMessage } from "baileys";

/** What a single incoming WhatsApp message means for the store. */
export type Extracted =
  | { kind: "message"; text: string; quotedSender: string | null; quotedText: string | null }
  | { kind: "edit"; targetId: string; text: string }
  | { kind: "delete"; targetId: string }
  | { kind: "ignore" };

const MAX_QUOTE = 200;

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

/** Text of a message body, with placeholders for media. Returns null for things not worth summarizing. */
export function bodyText(content: proto.IMessage | null | undefined): string | null {
  const m = normalizeMessageContent(content);
  if (!m) return null;
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage) return withCaption("[תמונה]", m.imageMessage.caption);
  if (m.videoMessage) return withCaption(m.videoMessage.gifPlayback ? "[GIF]" : "[וידאו]", m.videoMessage.caption);
  if (m.documentMessage) {
    const name = m.documentMessage.fileName ? ` ${m.documentMessage.fileName}` : "";
    return withCaption(`[קובץ${name}]`, m.documentMessage.caption);
  }
  if (m.audioMessage) return m.audioMessage.ptt ? "[הודעה קולית]" : "[קובץ שמע]";
  if (m.locationMessage || m.liveLocationMessage) return "[מיקום]";
  if (m.contactMessage) return `[איש קשר: ${m.contactMessage.displayName ?? ""}]`;
  if (m.contactsArrayMessage) return "[אנשי קשר]";
  const poll = m.pollCreationMessage ?? m.pollCreationMessageV2 ?? m.pollCreationMessageV3;
  if (poll) {
    const options = (poll.options ?? []).map((o) => o.optionName).filter(Boolean).join(" / ");
    return `[סקר: ${poll.name ?? ""}${options ? ` | אפשרויות: ${options}` : ""}]`;
  }
  // Stickers, reactions, poll votes, system messages etc. are skipped.
  return null;
}

function withCaption(label: string, caption: string | null | undefined): string {
  return caption ? `${label} ${caption}` : label;
}

function contextInfoOf(m: proto.IMessage | undefined): proto.IContextInfo | null | undefined {
  if (!m) return undefined;
  return (
    m.extendedTextMessage?.contextInfo ??
    m.imageMessage?.contextInfo ??
    m.videoMessage?.contextInfo ??
    m.documentMessage?.contextInfo ??
    m.audioMessage?.contextInfo
  );
}

/**
 * Classifies a raw WhatsApp message.
 * `nameOf` turns a sender JID into a display name for quoted replies.
 */
export function extract(msg: WAMessage, nameOf: (jid: string) => string | undefined): Extracted {
  const content = normalizeMessageContent(msg.message);
  if (!content) return { kind: "ignore" };

  const protocol = content.protocolMessage;
  if (protocol) {
    const targetId = protocol.key?.id;
    if (!targetId) return { kind: "ignore" };
    if (protocol.type === proto.Message.ProtocolMessage.Type.REVOKE) return { kind: "delete", targetId };
    if (protocol.type === proto.Message.ProtocolMessage.Type.MESSAGE_EDIT) {
      const text = bodyText(protocol.editedMessage);
      return text ? { kind: "edit", targetId, text } : { kind: "ignore" };
    }
    return { kind: "ignore" };
  }

  const text = bodyText(content);
  if (!text) return { kind: "ignore" };

  const ctx = contextInfoOf(content);
  let quotedText: string | null = null;
  let quotedSender: string | null = null;
  if (ctx?.quotedMessage) {
    const q = bodyText(ctx.quotedMessage);
    if (q) quotedText = clip(q, MAX_QUOTE);
    if (ctx.participant) quotedSender = nameOf(ctx.participant) ?? null;
  }
  return { kind: "message", text, quotedSender, quotedText };
}
