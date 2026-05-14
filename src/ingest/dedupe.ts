import { stableHash } from "../rag/chunker.js";

export function dedupeByIdOrHash<T extends { id?: string; text: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = item.id || stableHash(item.text);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}
