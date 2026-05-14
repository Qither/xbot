import { loadConfig } from "./config/load.js";
import { SqliteAuditStore } from "./audit/sqliteAudit.js";
import { createVectorStore } from "./rag/factory.js";
import { createEmbeddingProvider, createModelProvider } from "./models/embeddings.js";
import { retrieveEvidence } from "./rag/retriever.js";
import { summarizeByTopic, answerChatQuestion } from "./rag/summarizer.js";
import { clearAllLocalState, clearConversation, clearTargetPosts } from "./workflows/clearData.js";

function usage(): never {
  console.log(`xbot commands:
  config-check
  health
  model-health
  summarize <targetHandle> <query>
  ask-chat <conversationId> <question>
  clear-target <targetHandle>
  clear-conversation <conversationId>
  clear-all`);
  process.exit(1);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (!command) usage();
  const config = loadConfig();
  const audit = new SqliteAuditStore(`${config.dataDir}/xbot.sqlite`);
  const vectorStore = createVectorStore(config);
  const embeddingProvider = createEmbeddingProvider(config);
  const modelProvider = createModelProvider(config);

  if (command === "config-check") {
    console.log(JSON.stringify({ ok: true, config: { ...config, openaiApiKey: config.openaiApiKey ? "[set]" : undefined } }, null, 2));
    return;
  }
  if (command === "health") {
    console.log(JSON.stringify({ ok: true, vectorStore: await vectorStore.health() }, null, 2));
    return;
  }
  if (command === "model-health") {
    const [embedding] = await embeddingProvider.embed(["xbot model health check"]);
    const generated = await modelProvider.generate({
      system: "Reply with a short health-check response.",
      prompt: "Say ok."
    });
    console.log(
      JSON.stringify(
        {
          ok: true,
          modelProvider: modelProvider.name,
          embeddingProvider: embeddingProvider.name,
          embeddingDimensions: embedding.length,
          responsePreview: generated.text.slice(0, 160)
        },
        null,
        2
      )
    );
    return;
  }
  if (command === "summarize") {
    const [targetHandle, ...queryParts] = args;
    if (!targetHandle) usage();
    const query = queryParts.join(" ") || `Summarize ${targetHandle}`;
    const evidence = await retrieveEvidence(query, embeddingProvider, vectorStore, { sourceType: "post", target: targetHandle, topK: 8 });
    console.log(await summarizeByTopic(targetHandle, evidence, modelProvider));
    return;
  }
  if (command === "ask-chat") {
    const [conversationId, ...questionParts] = args;
    if (!conversationId || questionParts.length === 0) usage();
    const question = questionParts.join(" ");
    const evidence = await retrieveEvidence(question, embeddingProvider, vectorStore, { sourceType: "chat", conversationId, topK: 8 });
    console.log(await answerChatQuestion(question, evidence, modelProvider));
    return;
  }
  if (command === "clear-target") {
    const [targetHandle] = args;
    if (!targetHandle) usage();
    await clearTargetPosts(audit, vectorStore, targetHandle);
    console.log(`cleared target posts for ${targetHandle}`);
    return;
  }
  if (command === "clear-conversation") {
    const [conversationId] = args;
    if (!conversationId) usage();
    await clearConversation(audit, vectorStore, conversationId);
    console.log(`cleared conversation ${conversationId}`);
    return;
  }
  if (command === "clear-all") {
    await clearAllLocalState(audit, vectorStore);
    console.log("cleared local state");
    return;
  }
  usage();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
