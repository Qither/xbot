import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { TimelinePage } from "../../src/x/timeline.js";
import { DmPage } from "../../src/x/dm.js";

const fixtureUrl = pathToFileURL(resolve("tests/fixtures/mock-x/index.html")).toString();

test("reads visible timeline posts and ignores hidden content", async ({ page }) => {
  await page.goto(fixtureUrl);
  const timeline = new TimelinePage(page);
  const posts = await timeline.readVisiblePosts({ targetHandle: "alice", limit: 500 });
  expect(posts).toHaveLength(2);
  expect(posts.map((post) => post.text)).not.toContain("Hidden post must not be ingested.");
  expect(posts[0]?.url).toContain("/alice/status/1");
});

test("reads DM identity and visible messages from mock thread", async ({ page }) => {
  await page.goto(fixtureUrl);
  const dm = new DmPage(page);
  await expect(page.locator('[data-testid="dmComposerSendButton"]')).toBeVisible();
  await expect(page.locator('[data-testid="thread-recipient"]')).toHaveText("@alice");
  await expect(page.locator('[data-testid="message"]')).toHaveCount(2);
  expect(await dm.readThreadIdentity()).toMatchObject({ recipientHandle: "alice" });
  const messages = await dm.readVisibleMessages("me");
  expect(messages).toHaveLength(2);
  expect(messages[0]?.direction).toBe("inbound");
  expect(messages[1]?.direction).toBe("outbound");
});

test("refuses to click send without send gate approval", async ({ page }) => {
  await page.goto(fixtureUrl);
  const dm = new DmPage(page);
  await expect(
    dm.sendApprovedDraft({
      allowed: false,
      escalated: false,
      reasons: ["missing-rag-evidence"],
      nextState: {
        conversationId: "c1",
        phase: "safetyGatedSendOrEscalate",
        unresolvedTurnCount: 0,
        escalated: false,
        escalationReasons: []
      }
    })
  ).rejects.toThrow(/Send gate did not approve/);
});
