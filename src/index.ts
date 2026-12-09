import makeWASocket, {
  Browsers,
  DisconnectReason,
  isJidGroup,
  toNumber,
  useSqliteAuthState,
  type WAMessage,
} from "baileys";
import path from "node:path";
import fs from "node:fs";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { parseCommand } from "./command.js";
import { config } from "./config.js";
import { MessageStore } from "./db.js";
import { bodyText, extract } from "./extract.js";
import { Summarizer } from "./summarize.js";
import { buildTranscript } from "./transcript.js";

const logger = pino({ level: config.logLevel });
// Baileys is very chatty; keep its own logs quieter than ours.
const waLogger = logger.child({ module: "baileys" }, { level: config.logLevel === "debug" ? "debug" : "warn" });

/** Commands older than this (e.g. delivered after a reconnect) are ignored. */
const MAX_COMMAND_AGE_SECONDS = 5 * 60;

function hoursLabel(hours: number): string {
  if (hours === 1) return "השעה האחרונה";
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} השעות האחרונות`;
}

async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  fs.mkdirSync(config.dataDir, { recursive: true });

  const store = new MessageStore(config.dataDir);
  const summarizer = new Summarizer(config.model);
  const { state, saveCreds, close: closeAuth } = await useSqliteAuthState({
    dbPath: path.join(config.dataDir, "auth.db"),
  });

  /** Last known display name per sender JID (phone JID and LID), for quoted replies. */
  const names = new Map<string, string>();
  const lastSummaryAt = new Map<string, number>();
  const busy = new Set<string>();

  const sock = makeWASocket({
    auth: state,
    logger: waLogger,
    autoConnect: false,
    browser: Browsers.ubuntu("Amalek Bot"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  sock.ev.on("creds.update", saveCreds);

  let pairingRequested = false;
  sock.ev.on("connection.update", async (update) => {
    const { connection, qr, lastDisconnect } = update;
    if (qr) {
      if (config.pairingPhone) {
        if (!pairingRequested) {
          pairingRequested = true;
          try {
            const code = await sock.requestPairingCode(config.pairingPhone);
            logger.info(
              `Pairing code: ${code}  (WhatsApp on the bot's phone > Linked devices > Link a device > Link with phone number instead)`,
            );
          } catch (err) {
            logger.error({ err }, "Could not get a pairing code");
          }
        }
      } else {
        logger.info("Scan this QR code with WhatsApp on the bot's phone (Linked devices > Link a device):");
        qrcode.generate(qr, { small: true });
      }
    }
    if (connection === "open") logger.info("Connected to WhatsApp");
    if (connection === "close") {
      const status = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      if (status === DisconnectReason.loggedOut) {
        logger.error(
          `Logged out of WhatsApp. Delete ${path.join(config.dataDir, "auth.db")} and restart to link the bot again.`,
        );
        shutdown(1);
      } else {
        logger.warn({ status }, "Connection closed; Baileys will reconnect if it can");
      }
    }
  });

  async function reply(msg: WAMessage, text: string): Promise<void> {
    await sock.sendMessage(msg.key.remoteJid!, { text }, { quoted: msg });
  }

  async function handleCommand(msg: WAMessage, groupId: string, hours: number, capped: boolean): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    if (busy.has(groupId)) return;
    const last = lastSummaryAt.get(groupId);
    if (last && now - last < config.cooldownSeconds) {
      const wait = Math.ceil((config.cooldownSeconds - (now - last)) / 60);
      await reply(msg, `⏳ רגע, סיכום נשלח ממש עכשיו. אפשר לבקש שוב בעוד ${wait} דק'.`);
      return;
    }

    busy.add(groupId);
    try {
      const messages = store.since(groupId, now - Math.round(hours * 3600));
      if (messages.length === 0) {
        await reply(msg, `🤷 לא מצאתי הודעות ב${hoursLabel(hours)}.`);
        return;
      }
      lastSummaryAt.set(groupId, now);
      const transcript = buildTranscript(messages, {
        timeZone: config.timeZone,
        maxChars: config.maxTranscriptChars,
      });
      const summary = await summarizer.summarize(transcript.text, { hours, truncated: transcript.truncated });
      const header = `📝 *אמלק: ${hoursLabel(hours)}* (${transcript.included} הודעות)`;
      const cappedNote = capped ? `\n_(אפשר לסכם עד ${config.maxHours} שעות אחורה)_` : "";
      await reply(msg, `${header}${cappedNote}\n\n${summary}`);
      logger.info({ groupId, hours, messages: transcript.included }, "Sent summary");
    } catch (err) {
      logger.error({ err, groupId }, "Summary failed");
      lastSummaryAt.delete(groupId);
      await reply(msg, "😕 משהו השתבש ביצירת הסיכום. נסו שוב עוד כמה דקות.").catch(() => {});
    } finally {
      busy.delete(groupId);
    }
  }

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    for (const msg of messages) {
      try {
        const groupId = msg.key.remoteJid;
        if (!groupId || !isJidGroup(groupId) || !msg.message || !msg.key.id) continue;
        if (msg.key.fromMe) continue; // the bot's own summaries

        const senderJid = msg.key.participant ?? "";
        const senderAlt = msg.key.participantAlt ?? undefined;
        const senderName = msg.pushName || (senderAlt ?? senderJid).split("@")[0] || "?";
        if (senderJid) names.set(senderJid, senderName);
        if (senderAlt) names.set(senderAlt, senderName);

        const timestamp = toNumber(msg.messageTimestamp) || Math.floor(Date.now() / 1000);

        // Summary command?
        const text = bodyText(msg.message);
        const command = text ? parseCommand(text, config) : null;
        if (command) {
          const age = Date.now() / 1000 - timestamp;
          if (type === "notify" && age < MAX_COMMAND_AGE_SECONDS) {
            void handleCommand(msg, groupId, command.hours, command.capped);
          }
          continue; // commands are not stored or summarized
        }

        const extracted = extract(msg, (jid) => names.get(jid));
        switch (extracted.kind) {
          case "message":
            store.add({
              id: msg.key.id,
              groupId,
              senderId: senderAlt ?? senderJid,
              senderName,
              timestamp,
              text: extracted.text,
              quotedSender: extracted.quotedSender,
              quotedText: extracted.quotedText,
            });
            break;
          case "edit":
            store.edit(groupId, extracted.targetId, extracted.text);
            break;
          case "delete":
            store.remove(groupId, extracted.targetId);
            break;
        }
      } catch (err) {
        logger.error({ err }, "Failed to process a message");
      }
    }
  });

  const purge = () => {
    const cutoff = Math.floor(Date.now() / 1000) - config.retentionHours * 3600;
    const removed = store.purgeOlderThan(cutoff);
    if (removed) logger.info({ removed }, "Deleted old messages");
  };
  purge();
  const purgeTimer = setInterval(purge, 60 * 60 * 1000);

  let shuttingDown = false;
  function shutdown(code = 0): void {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(purgeTimer);
    try {
      sock.end(undefined);
    } catch {
      /* already closed */
    }
    closeAuth();
    store.close();
    process.exit(code);
  }
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  await sock.connect();
  logger.info(`Amalek bot started. Trigger: "${config.trigger} <hours>"`);
}

main().catch((err) => {
  logger.fatal({ err }, "Bot crashed");
  process.exit(1);
});
