import type { Locator, Page } from "playwright";
import type { SendGateResult } from "../domain/types.js";
import type { DmThreadIdentity, XThreadMessage } from "./types.js";
import { X_SELECTORS } from "./selectors.js";

export class DmPage {
  constructor(private readonly page: Page) {}

  async readThreadIdentity(): Promise<DmThreadIdentity> {
    const recipientText = ((await this.page.locator(X_SELECTORS.threadRecipient).first().textContent().catch(() => "")) ?? "").trim();
    const recipientHandle = recipientText.match(/@[\w_]+/)?.[0]?.replace("@", "") ?? recipientText;
    const conversationId = this.page.url().split("/").filter(Boolean).at(-1) ?? recipientHandle;
    if (!recipientHandle) throw new Error("Unable to verify DM thread recipient identity");
    return { conversationId, recipientHandle };
  }

  async readVisibleMessages(currentUserHandle: string): Promise<XThreadMessage[]> {
    const locators = this.page.locator(X_SELECTORS.dmMessage);
    const count = await locators.count();
    const messages: XThreadMessage[] = [];
    for (let index = 0; index < count; index += 1) {
      const message = locators.nth(index);
      if (!(await message.isVisible().catch(() => false))) continue;
      const text = ((await message.textContent().catch(() => "")) ?? "").trim();
      if (!text) continue;
      const author = (await message.getAttribute("data-author").catch(() => undefined)) ?? "";
      const id = (await message.getAttribute("data-message-id").catch(() => undefined)) ?? `message-${index}`;
      const timestamp = (await message.getAttribute("data-time").catch(() => undefined)) ?? new Date(0).toISOString();
      messages.push({
        id,
        text,
        author,
        direction: author.replace("@", "") === currentUserHandle.replace("@", "") ? "outbound" : "inbound",
        timestamp
      });
    }
    return messages;
  }

  async fillDraft(draft: string): Promise<void> {
    const composer = this.composer();
    await composer.fill(draft);
  }

  async sendApprovedDraft(gateResult: SendGateResult): Promise<void> {
    if (!gateResult.allowed) {
      throw new Error(`Send gate did not approve this send: ${gateResult.reasons.join(", ")}`);
    }
    await this.page.locator(X_SELECTORS.dmSendButton).first().click();
  }

  private composer(): Locator {
    return this.page.locator(X_SELECTORS.dmComposer).first();
  }
}
