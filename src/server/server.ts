import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { loadConfig } from "../config/load.js";
import { SqliteAuditStore } from "../audit/sqliteAudit.js";
import { createVectorStore } from "../rag/factory.js";
import { createEmbeddingProvider, createModelProvider } from "../models/embeddings.js";
import { retrieveEvidence } from "../rag/retriever.js";
import { summarizeByTopic, answerChatQuestion } from "../rag/summarizer.js";
import { createLocalSecurity, assertLocalWriteAuthorized } from "./security.js";
import { clearAllLocalState, clearConversation, clearTargetPosts } from "../workflows/clearData.js";

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

function sendJson(response: ServerResponse, statusCode: number, body: unknown): void {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body, null, 2));
}

export async function startServer(): Promise<void> {
  const config = loadConfig();
  const audit = new SqliteAuditStore(`${config.dataDir}/xbot.sqlite`);
  const vectorStore = createVectorStore(config);
  const embeddingProvider = createEmbeddingProvider(config);
  const modelProvider = createModelProvider(config);
  const security = createLocalSecurity();

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", `http://${config.uiHost}:${config.uiPort}`);
      if (request.method === "GET" && url.pathname === "/health") {
        sendJson(response, 200, {
          ok: true,
          vectorStore: await vectorStore.health(),
          tokenHeader: "x-xbot-token",
          csrfHeader: "x-csrf-token"
        });
        return;
      }
      if (request.method === "POST" && url.pathname === "/summarize") {
        const body = await readJson(request);
        const targetHandle = String(body.targetHandle ?? "");
        const query = String(body.query ?? `Summarize ${targetHandle}`);
        const evidence = await retrieveEvidence(query, embeddingProvider, vectorStore, { sourceType: "post", target: targetHandle, topK: 8 });
        sendJson(response, 200, { targetHandle, evidence, summary: await summarizeByTopic(targetHandle, evidence, modelProvider) });
        return;
      }
      if (request.method === "POST" && url.pathname === "/ask-chat") {
        const body = await readJson(request);
        const question = String(body.question ?? "");
        const conversationId = String(body.conversationId ?? "");
        const evidence = await retrieveEvidence(question, embeddingProvider, vectorStore, { sourceType: "chat", conversationId, topK: 8 });
        sendJson(response, 200, { conversationId, evidence, answer: await answerChatQuestion(question, evidence, modelProvider) });
        return;
      }
      if (request.method === "POST" && url.pathname.startsWith("/clear/")) {
        assertLocalWriteAuthorized(request, security);
        const body = await readJson(request);
        if (url.pathname === "/clear/target") await clearTargetPosts(audit, vectorStore, String(body.targetHandle ?? ""));
        else if (url.pathname === "/clear/conversation") await clearConversation(audit, vectorStore, String(body.conversationId ?? ""));
        else if (url.pathname === "/clear/all") await clearAllLocalState(audit, vectorStore);
        else {
          sendJson(response, 404, { error: "not found" });
          return;
        }
        sendJson(response, 200, { ok: true });
        return;
      }
      sendJson(response, 404, { error: "not found" });
    } catch (error) {
      const statusCode = typeof (error as { statusCode?: unknown }).statusCode === "number" ? ((error as { statusCode: number }).statusCode) : 500;
      sendJson(response, statusCode, { error: error instanceof Error ? error.message : String(error) });
    }
  });

  server.listen(config.uiPort, config.uiHost, () => {
    console.log(`xbot local server listening on http://${config.uiHost}:${config.uiPort}`);
    console.log(`local session token: ${security.sessionToken}`);
    console.log(`local csrf token: ${security.csrfToken}`);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
