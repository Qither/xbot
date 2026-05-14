import type { Page } from "playwright";
import type { TimelineReadOptions, XPost } from "./types.js";
import { X_SELECTORS } from "./selectors.js";

function normalizeHandle(handle: string): string {
  return handle.replace(/^@/, "").trim();
}

export class TimelinePage {
  constructor(private readonly page: Page) {}

  async gotoProfile(targetHandle: string): Promise<void> {
    await this.page.goto(`https://x.com/${normalizeHandle(targetHandle)}`, { waitUntil: "domcontentloaded" });
  }

  async readVisiblePosts(options: TimelineReadOptions): Promise<XPost[]> {
    const limit = Math.min(options.limit, 500);
    const articles = this.page.locator(X_SELECTORS.timelineArticle);
    const count = Math.min(await articles.count(), limit);
    const posts: XPost[] = [];
    for (let index = 0; index < count; index += 1) {
      const article = articles.nth(index);
      if (!(await article.isVisible().catch(() => false))) continue;
      const textLocator = article.locator(X_SELECTORS.postText).first();
      const text = (await textLocator.textContent().catch(() => ""))?.trim() ?? "";
      if (!text) continue;
      const timeLocator = article.locator(X_SELECTORS.postTime).first();
      const timestamp = (await timeLocator.getAttribute("datetime").catch(() => undefined)) ?? undefined;
      const link = article.locator("a[href*='/status/']").first();
      const href = (await link.getAttribute("href").catch(() => undefined)) ?? undefined;
      posts.push({
        id: href ? href.split("/").filter(Boolean).at(-1) ?? `${options.targetHandle}-${index}` : `${options.targetHandle}-${index}`,
        text,
        author: normalizeHandle(options.targetHandle),
        timestamp,
        url: href ? new URL(href, "https://x.com").toString() : undefined
      });
    }
    return posts.slice(0, limit);
  }
}
