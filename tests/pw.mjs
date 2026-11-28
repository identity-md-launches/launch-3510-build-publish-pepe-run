// Loads Playwright from IMD_PLAYWRIGHT, a local install, or the global Playwright MCP install, and
// points it at whichever browser build is in the Playwright cache (the cached revision may differ
// from the one the Playwright version expects).
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const candidates = [
  process.env.IMD_PLAYWRIGHT_REAL,
  join(process.execPath, "../../lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs"),
  join(homedir(), ".npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs"),
].filter(Boolean);

export async function loadPlaywright() {
  try { return await import("playwright"); } catch { /* not installed locally */ }
  for (const c of candidates) if (existsSync(c)) return import(pathToFileURL(c).href);
  throw new Error("Playwright not found. Install it with `npm i -D playwright` or set IMD_PLAYWRIGHT_REAL.");
}

export function cachedBrowser(prefix, rel) {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), ".cache", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const dirs = readdirSync(root).filter((d) => d.startsWith(prefix + "-")).sort((a, b) => Number(b.split("-").pop()) - Number(a.split("-").pop()));
  for (const d of dirs) { const p = join(root, d, rel); if (existsSync(p)) return p; }
  return undefined;
}

export const chromiumPath = () => cachedBrowser("chromium_headless_shell", "chrome-headless-shell-linux64/chrome-headless-shell") ?? cachedBrowser("chromium", "chrome-linux64/chrome");
