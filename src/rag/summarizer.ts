import type { EvidenceRef, ModelProvider } from "../domain/types.js";
import { formatEvidence } from "./evidence.js";

export function buildTopicViewpointPrompt(targetHandle: string, evidence: EvidenceRef[]): string {
  return [
    `Summarize @${targetHandle}'s visible posts by topic and viewpoint.`,
    "Use only the evidence below. Group claims by recurring themes. If evidence is thin, say so.",
    formatEvidence(evidence)
  ].join("\n\n");
}

export function buildChatQuestionPrompt(question: string, evidence: EvidenceRef[]): string {
  if (evidence.length === 0) {
    return `Question: ${question}\n\nNo retrieved chat evidence is available. Respond with insufficient evidence.`;
  }
  return [
    "Answer the operator's question using only retrieved chat evidence.",
    `Question: ${question}`,
    formatEvidence(evidence)
  ].join("\n\n");
}

export async function summarizeByTopic(targetHandle: string, evidence: EvidenceRef[], provider: ModelProvider): Promise<string> {
  const result = await provider.generate({
    system: "You are a concise analyst. Cite evidence numbers in the answer.",
    prompt: buildTopicViewpointPrompt(targetHandle, evidence)
  });
  return result.text;
}

export async function answerChatQuestion(question: string, evidence: EvidenceRef[], provider: ModelProvider): Promise<string> {
  if (evidence.length === 0) return "Insufficient evidence in indexed chat history.";
  const result = await provider.generate({
    system: "Answer only from provided chat evidence. If evidence is insufficient, say so.",
    prompt: buildChatQuestionPrompt(question, evidence)
  });
  return result.text;
}
