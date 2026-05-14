import { mkdirSync } from "node:fs";
import type { BrowserContext } from "playwright";
import { chromium } from "playwright";

export interface BrowserSessionOptions {
  userDataDir: string;
  headless?: boolean;
}

export async function launchLocalBrowserSession(options: BrowserSessionOptions): Promise<BrowserContext> {
  if (!options.userDataDir.trim()) throw new Error("Dedicated userDataDir is required");
  if (/Default$|User Data$|Chrome\/User Data/i.test(options.userDataDir)) {
    throw new Error("Refusing to automate a default Chrome profile; use a dedicated automation profile directory");
  }
  mkdirSync(options.userDataDir, { recursive: true });
  const launchOptions: NonNullable<Parameters<typeof chromium.launchPersistentContext>[1]> = {
    headless: options.headless ?? false,
    viewport: { width: 1280, height: 900 }
  };
  return chromium.launchPersistentContext(options.userDataDir, launchOptions);
}
