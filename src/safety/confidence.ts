export function isLowConfidence(confidence: number, threshold: number): boolean {
  return !Number.isFinite(confidence) || confidence < threshold;
}
