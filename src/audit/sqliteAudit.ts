import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { AuditEvent, ChatMessage, ConversationState, SourceDocument } from "../domain/types.js";
import { eventTypeRequiresRedaction, redactDetails } from "./events.js";

export class SqliteAuditStore {
  private db: DatabaseSync;

  constructor(path: string = ":memory:") {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS source_documents (
        id TEXT PRIMARY KEY,
        source_type TEXT NOT NULL,
        text TEXT,
        author TEXT,
        target TEXT,
        url TEXT,
        timestamp TEXT,
        visibility TEXT NOT NULL,
        metadata_json TEXT
      );
      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        participant_handle TEXT NOT NULL,
        direction TEXT NOT NULL,
        text TEXT,
        timestamp TEXT NOT NULL,
        platform_message_id TEXT
      );
      CREATE TABLE IF NOT EXISTS conversation_state (
        conversation_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        workflow TEXT NOT NULL,
        actor TEXT NOT NULL,
        status TEXT NOT NULL,
        source_refs_json TEXT,
        evidence_ids_json TEXT,
        reasons_json TEXT,
        details_json TEXT
      );
      CREATE TABLE IF NOT EXISTS clear_tombstones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scope TEXT NOT NULL,
        target TEXT,
        timestamp TEXT NOT NULL,
        details_json TEXT
      );
    `);
    this.migrateAuditEventOrder();
  }

  private migrateAuditEventOrder(): void {
    const columns = this.db.prepare("PRAGMA table_info(audit_events)").all() as Array<{ name: string }>;
    if (columns.some((column) => column.name === "seq")) return;
    this.db.exec(`
      ALTER TABLE audit_events RENAME TO audit_events_legacy;
      CREATE TABLE audit_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        workflow TEXT NOT NULL,
        actor TEXT NOT NULL,
        status TEXT NOT NULL,
        source_refs_json TEXT,
        evidence_ids_json TEXT,
        reasons_json TEXT,
        details_json TEXT
      );
      INSERT INTO audit_events (
        id, type, timestamp, workflow, actor, status,
        source_refs_json, evidence_ids_json, reasons_json, details_json
      )
      SELECT
        id, type, timestamp, workflow, actor, status,
        source_refs_json, evidence_ids_json, reasons_json, details_json
      FROM audit_events_legacy
      ORDER BY rowid;
      DROP TABLE audit_events_legacy;
    `);
  }

  upsertSource(document: SourceDocument): void {
    this.db.prepare(`
      INSERT INTO source_documents (id, source_type, text, author, target, url, timestamp, visibility, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        source_type=excluded.source_type,
        text=excluded.text,
        author=excluded.author,
        target=excluded.target,
        url=excluded.url,
        timestamp=excluded.timestamp,
        visibility=excluded.visibility,
        metadata_json=excluded.metadata_json
    `).run(
      document.id,
      document.sourceType,
      document.text,
      document.author ?? null,
      document.target ?? null,
      document.url ?? null,
      document.timestamp ?? null,
      document.visibility,
      JSON.stringify(document.metadata ?? {})
    );
  }

  listSources(): SourceDocument[] {
    const rows = this.db.prepare("SELECT * FROM source_documents ORDER BY id").all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      sourceType: row.source_type as SourceDocument["sourceType"],
      text: String(row.text ?? ""),
      author: row.author ? String(row.author) : undefined,
      target: row.target ? String(row.target) : undefined,
      url: row.url ? String(row.url) : undefined,
      timestamp: row.timestamp ? String(row.timestamp) : undefined,
      visibility: "authenticated-visible",
      metadata: JSON.parse(String(row.metadata_json ?? "{}")) as Record<string, unknown>
    }));
  }

  upsertChatMessage(message: ChatMessage): void {
    this.db.prepare(`
      INSERT INTO chat_messages (id, conversation_id, participant_handle, direction, text, timestamp, platform_message_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        conversation_id=excluded.conversation_id,
        participant_handle=excluded.participant_handle,
        direction=excluded.direction,
        text=excluded.text,
        timestamp=excluded.timestamp,
        platform_message_id=excluded.platform_message_id
    `).run(
      message.id,
      message.conversationId,
      message.participantHandle,
      message.direction,
      message.text,
      message.timestamp,
      message.platformMessageId ?? null
    );
  }

  listChatMessages(conversationId?: string): ChatMessage[] {
    const statement = conversationId
      ? this.db.prepare("SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY timestamp, id")
      : this.db.prepare("SELECT * FROM chat_messages ORDER BY conversation_id, timestamp, id");
    const rows = (conversationId ? statement.all(conversationId) : statement.all()) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      conversationId: String(row.conversation_id),
      participantHandle: String(row.participant_handle),
      direction: row.direction as ChatMessage["direction"],
      text: String(row.text ?? ""),
      timestamp: String(row.timestamp),
      platformMessageId: row.platform_message_id ? String(row.platform_message_id) : undefined
    }));
  }

  saveConversationState(state: ConversationState): void {
    this.db.prepare(`
      INSERT INTO conversation_state (conversation_id, state_json)
      VALUES (?, ?)
      ON CONFLICT(conversation_id) DO UPDATE SET state_json=excluded.state_json
    `).run(state.conversationId, JSON.stringify(state));
  }

  getConversationState(conversationId: string): ConversationState | undefined {
    const row = this.db.prepare("SELECT state_json FROM conversation_state WHERE conversation_id = ?").get(conversationId) as
      | { state_json: string }
      | undefined;
    return row ? (JSON.parse(row.state_json) as ConversationState) : undefined;
  }

  appendAuditEvent(event: AuditEvent): void {
    const details = eventTypeRequiresRedaction(event.type) ? redactDetails(event.details) : event.details;
    this.db.prepare(`
      INSERT INTO audit_events (id, type, timestamp, workflow, actor, status, source_refs_json, evidence_ids_json, reasons_json, details_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.id,
      event.type,
      event.timestamp,
      event.workflow,
      event.actor,
      event.status,
      JSON.stringify(event.sourceRefs ?? []),
      JSON.stringify(event.evidenceIds ?? []),
      JSON.stringify(event.reasons ?? []),
      JSON.stringify(details ?? {})
    );
  }

  listAuditEvents(): AuditEvent[] {
    const rows = this.db.prepare("SELECT * FROM audit_events ORDER BY seq").all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      type: row.type as AuditEvent["type"],
      timestamp: String(row.timestamp),
      workflow: String(row.workflow),
      actor: row.actor as AuditEvent["actor"],
      status: row.status as AuditEvent["status"],
      sourceRefs: JSON.parse(String(row.source_refs_json ?? "[]")) as string[],
      evidenceIds: JSON.parse(String(row.evidence_ids_json ?? "[]")) as string[],
      reasons: JSON.parse(String(row.reasons_json ?? "[]")) as string[],
      details: JSON.parse(String(row.details_json ?? "{}")) as Record<string, unknown>
    }));
  }

  clearTargetPosts(targetHandle: string): void {
    this.db.prepare("DELETE FROM source_documents WHERE source_type = 'post' AND target = ?").run(targetHandle);
    this.addClearTombstone("target-posts", targetHandle);
  }

  clearChat(conversationId: string): void {
    this.db.prepare("UPDATE chat_messages SET text = NULL WHERE conversation_id = ?").run(conversationId);
    this.db.prepare("DELETE FROM source_documents WHERE source_type = 'chat' AND target = ?").run(conversationId);
    this.addClearTombstone("chat", conversationId);
  }

  clearAllLocalState(): void {
    this.db.exec(`
      DELETE FROM source_documents;
      UPDATE chat_messages SET text = NULL;
      DELETE FROM conversation_state;
    `);
    this.addClearTombstone("all", "all");
  }

  private addClearTombstone(scope: string, target: string): void {
    this.db.prepare("INSERT INTO clear_tombstones (scope, target, timestamp, details_json) VALUES (?, ?, ?, ?)").run(
      scope,
      target,
      new Date().toISOString(),
      JSON.stringify({ bodyRetention: "redacted" })
    );
  }
}
