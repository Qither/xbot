import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SqliteAuditStore } from "../../src/audit/sqliteAudit.js";
import { createAuditEvent } from "../../src/audit/events.js";
import type { ChatMessage, SourceDocument } from "../../src/domain/types.js";

describe("SQLite persistence", () => {
  it("stores sources, chats, state, and redacted audit tombstones", () => {
    const store = new SqliteAuditStore(":memory:");
    const source: SourceDocument = {
      id: "post:alice:1",
      sourceType: "post",
      text: "hello",
      author: "alice",
      target: "alice",
      visibility: "authenticated-visible"
    };
    store.upsertSource(source);
    expect(store.listSources()).toHaveLength(1);

    const message: ChatMessage = {
      id: "m1",
      conversationId: "c1",
      participantHandle: "alice",
      direction: "inbound",
      text: "secret body",
      timestamp: "2026-01-01T00:00:00.000Z"
    };
    store.upsertChatMessage(message);
    expect(store.listChatMessages("c1")[0]?.text).toBe("secret body");

    store.appendAuditEvent(
      createAuditEvent({
        type: "safety_decision",
        workflow: "test",
        actor: "system",
        status: "blocked",
        details: { message: "sensitive", token: "secret", safe: "ok" }
      })
    );
    expect(store.listAuditEvents()[0]?.details).toEqual({ message: "[redacted]", token: "[redacted]", safe: "ok" });

    store.clearChat("c1");
    expect(store.listChatMessages("c1")[0]?.text).toBe("");
    store.close();
  });

  it("migrates legacy audit tables without seq and preserves insertion order", () => {
    const dir = mkdtempSync(join(tmpdir(), "xbot-sqlite-"));
    try {
      const dbPath = join(dir, "legacy.sqlite");
      const db = new DatabaseSync(dbPath);
      db.exec(`
        CREATE TABLE audit_events (
          id TEXT PRIMARY KEY,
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
        INSERT INTO audit_events VALUES
          ('z-id', 'send_attempt', '2026-01-01T00:00:00.000Z', 'legacy', 'system', 'started', '[]', '[]', '[]', '{}'),
          ('a-id', 'send_attempt', '2026-01-01T00:00:00.000Z', 'legacy', 'system', 'completed', '[]', '[]', '[]', '{}');
      `);
      db.close();

      const store = new SqliteAuditStore(dbPath);
      expect(store.listAuditEvents().map((event) => event.status)).toEqual(["started", "completed"]);
      store.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
