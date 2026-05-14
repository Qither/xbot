export type SourceType = "post" | "chat";
export type MessageDirection = "inbound" | "outbound";
export type VisibilityScope = "authenticated-visible";
export type ProviderKind = "openai" | "openai-compatible" | "mock";
export type VectorStoreKind = "lancedb" | "fallback";

export interface SourceDocument {
  id: string;
  sourceType: SourceType;
  text: string;
  author?: string;
  target?: string;
  url?: string;
  timestamp?: string;
  visibility: VisibilityScope;
  metadata?: Record<string, unknown>;
}

export interface PostRecord {
  id: string;
  targetHandle: string;
  text: string;
  url?: string;
  timestamp?: string;
  ingestionRunId: string;
  dedupeHash: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  participantHandle: string;
  direction: MessageDirection;
  text: string;
  timestamp: string;
  platformMessageId?: string;
}

export type ConversationPhase =
  | "noRecipientSelected"
  | "recipientSelected"
  | "firstManualOnly"
  | "awaitingInbound"
  | "eligibleForAutoDraft"
  | "safetyGatedSendOrEscalate";

export interface ConversationState {
  conversationId: string;
  selectedRecipient?: string;
  currentThreadRecipient?: string;
  phase: ConversationPhase;
  firstManualDmAt?: string;
  lastInboundMessageId?: string;
  lastInboundAt?: string;
  lastAutoReplyAt?: string;
  unresolvedTurnCount: number;
  escalated: boolean;
  escalationReasons: string[];
}

export interface EvidenceRef {
  documentId: string;
  chunkId: string;
  sourceType: SourceType;
  snippet: string;
  score: number;
  timestamp?: string;
  url?: string;
}

export interface GenerationRequest {
  prompt: string;
  system?: string;
  model?: string;
  temperature?: number;
  metadata?: Record<string, unknown>;
}

export interface GenerationResult {
  text: string;
  confidence: number;
  provider: string;
  model: string;
  metadata?: Record<string, unknown>;
}

export interface ModelProviderCapabilities {
  generation: boolean;
  embeddings: boolean;
  jsonMode: boolean;
  streaming: boolean;
}

export interface ModelProvider {
  name: string;
  kind: ProviderKind;
  capabilities: ModelProviderCapabilities;
  generate(request: GenerationRequest): Promise<GenerationResult>;
}

export interface EmbeddingProvider {
  name: string;
  kind: ProviderKind;
  dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

export type SafetyAction = "allow" | "block" | "escalate";

export interface SafetyDecision {
  action: SafetyAction;
  reasons: string[];
  confidence: number;
  requiredEvidence: boolean;
}

export type AuditEventType =
  | "ingest"
  | "retrieve"
  | "model_call"
  | "safety_decision"
  | "send_attempt"
  | "escalation"
  | "clear";

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  timestamp: string;
  workflow: string;
  actor: "operator" | "system";
  status: "started" | "completed" | "blocked" | "failed";
  sourceRefs?: string[];
  evidenceIds?: string[];
  reasons?: string[];
  details?: Record<string, unknown>;
}

export interface SendAttempt {
  conversationId: string;
  recipient: string;
  threadRecipient: string;
  draft: string;
  inboundText?: string;
  evidence: EvidenceRef[];
  modelConfidence: number;
  now: Date;
  inboundMessageId?: string;
  inboundAt?: string;
}

export interface SendGateResult {
  allowed: boolean;
  escalated: boolean;
  reasons: string[];
  nextState: ConversationState;
}

export interface XPost {
  id: string;
  text: string;
  author: string;
  timestamp?: string;
  url?: string;
}

export interface XThreadMessage {
  id: string;
  text: string;
  author: string;
  direction: MessageDirection;
  timestamp?: string;
}
