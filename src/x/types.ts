import type { XPost, XThreadMessage } from "../domain/types.js";

export interface TimelineReadOptions {
  targetHandle: string;
  limit: number;
}

export interface DmThreadIdentity {
  conversationId: string;
  recipientHandle: string;
}

export type { XPost, XThreadMessage };
