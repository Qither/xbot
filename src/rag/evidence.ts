import type { EvidenceRef } from "../domain/types.js";

export function requireEvidence(evidence: EvidenceRef[], minimum = 1): boolean {
  return evidence.length >= minimum && evidence.every((item) => item.chunkId && item.snippet.trim().length > 0);
}

export function formatEvidence(evidence: EvidenceRef[]): string {
  return evidence
    .map((item, index) => {
      const source = item.url ?? item.timestamp ?? item.documentId;
      return `[${index + 1}] ${item.snippet} (${source}, score=${item.score.toFixed(3)})`;
    })
    .join("\n");
}

export function evidenceIds(evidence: EvidenceRef[]): string[] {
  return evidence.map((item) => item.chunkId);
}
