import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export type StoredMessage = {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  timestamp: number; // unix seconds
  text: string;
  quotedSender: string | null;
  quotedText: string | null;
};

type Row = {
  id: string;
  group_id: string;
  sender_id: string;
  sender_name: string;
  ts: number;
  text: string;
  quoted_sender: string | null;
  quoted_text: string | null;
};

export class MessageStore {
  private db: Database.Database;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.db = new Database(path.join(dataDir, "messages.db"));
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT NOT NULL,
        group_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        ts INTEGER NOT NULL,
        text TEXT NOT NULL,
        quoted_sender TEXT,
        quoted_text TEXT,
        PRIMARY KEY (group_id, id)
      );
      CREATE INDEX IF NOT EXISTS messages_group_ts ON messages (group_id, ts);
    `);
  }

  add(m: StoredMessage): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO messages (id, group_id, sender_id, sender_name, ts, text, quoted_sender, quoted_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(m.id, m.groupId, m.senderId, m.senderName, m.timestamp, m.text, m.quotedSender, m.quotedText);
  }

  edit(groupId: string, id: string, text: string): void {
    this.db.prepare(`UPDATE messages SET text = ? WHERE group_id = ? AND id = ?`).run(text, groupId, id);
  }

  remove(groupId: string, id: string): void {
    this.db.prepare(`DELETE FROM messages WHERE group_id = ? AND id = ?`).run(groupId, id);
  }

  since(groupId: string, sinceUnix: number): StoredMessage[] {
    const rows = this.db
      .prepare(`SELECT * FROM messages WHERE group_id = ? AND ts >= ? ORDER BY ts ASC, rowid ASC`)
      .all(groupId, sinceUnix) as Row[];
    return rows.map((r) => ({
      id: r.id,
      groupId: r.group_id,
      senderId: r.sender_id,
      senderName: r.sender_name,
      timestamp: r.ts,
      text: r.text,
      quotedSender: r.quoted_sender,
      quotedText: r.quoted_text,
    }));
  }

  /** Deletes messages older than the cutoff. Returns how many rows were deleted. */
  purgeOlderThan(cutoffUnix: number): number {
    return this.db.prepare(`DELETE FROM messages WHERE ts < ?`).run(cutoffUnix).changes;
  }

  close(): void {
    this.db.close();
  }
}
