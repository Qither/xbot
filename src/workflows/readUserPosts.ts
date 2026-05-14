import type { Page } from "playwright";
import type { AppConfig } from "../config/schema.js";
import type { EmbeddingProvider } from "../domain/types.js";
import type { SqliteAuditStore } from "../audit/sqliteAudit.js";
import type { VectorStore } from "../rag/store.js";
import { TimelinePage } from "../x/timeline.js";
import { ingestPosts } from "../ingest/postIngest.js";

export async function readAndIngestUserPosts(input: {
  page: Page;
  targetHandle: string;
  config: AppConfig;
  embeddingProvider: EmbeddingProvider;
  vectorStore: VectorStore;
  audit?: SqliteAuditStore;
}) {
  const timeline = new TimelinePage(input.page);
  await timeline.gotoProfile(input.targetHandle);
  const posts = await timeline.readVisiblePosts({ targetHandle: input.targetHandle, limit: input.config.postLimit });
  return ingestPosts({
    posts,
    targetHandle: input.targetHandle,
    embeddingProvider: input.embeddingProvider,
    vectorStore: input.vectorStore,
    audit: input.audit,
    limit: input.config.postLimit
  });
}
