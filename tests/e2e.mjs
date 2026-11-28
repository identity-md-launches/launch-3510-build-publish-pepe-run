// End-to-end check of the production export in real browsers (Chromium; WebKit smoke test).
// Serves dist/ under /preview/, injects a recording EIP-6963 test wallet, and drives the game.
// Usage: npm run build && node tests/e2e.mjs [outDir]
import { mkdirSync, writeFileSync } from "node:fs";
import { serve } from "../scripts/preview.mjs";
import { loadPlaywright, chromiumPath, cachedBrowser } from "./pw.mjs";

const out = process.argv[2] ?? "test/scratch/e2e";
mkdirSync(out, { recursive: true });
const { chromium, webkit } = await loadPlaywright();
const server = await serve(0);
const base = `http://127.0.0.1:${server.address().port}/preview/`;
const results = { base: "/preview/ on a local server", runs: [] };
let failures = 0;
const check = (r, name, ok, detail = "") => { r.checks.push({ name, ok: !!ok, detail }); if (!ok) failures++; };

// A test wallet: records every request; starts on Polygon (0x89) so the switch path is exercised.
const WALLET = () => {
  const calls = [];
  const listeners = {};
  let chain = "0x89";
  const provider = {
    request: async ({ method, params }) => {
      calls.push(method);
      if (method === "eth_accounts") return [];
      if (method === "eth_requestAccounts") return ["0x1111111111111111111111111111111111111111"];
      if (method === "eth_chainId") return chain;
      if (method === "wallet_switchEthereumChain") { chain = params[0].chainId; setTimeout(() => (listeners.chainChanged || []).forEach((f) => f(chain)), 0); return null; }
      if (method === "eth_call") return "0x" + (1234500000000000000000n).toString(16).padStart(64, "0");
      throw Object.assign(new Error("unsupported in test"), { code: 4200 });
    },
    on: (e, f) => { (listeners[e] ||= []).push(f); },
    removeListener: () => {},
  };
  const info = { uuid: "test-wallet-uuid", name: "Test Wallet", icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28'%3E%3Crect width='28' height='28' fill='%23f80'/%3E%3C/svg%3E", rdns: "io.metamask.test" };
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
  window.__walletCalls = calls;
};

const frames = (arr) => {
  const a = [...arr].filter((x) => x > 0).sort((x, y) => x - y);
  const q = (p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  return { samples: a.length, medianMs: +q(0.5).toFixed(2), p95Ms: +q(0.95).toFixed(2), p99Ms: +q(0.99).toFixed(2), maxMs: +a[a.length - 1].toFixed(2), fps: +(1000 / q(0.5)).toFixed(1) };
};

async function scenario(browserType, launchOpts, name, ctxOpts, touch) {
  const r = { name, checks: [] };
  results.runs.push(r);
  const browser = await browserType.launch(launchOpts);
  try {
    const ctx = await browser.newContext(ctxOpts);
    await ctx.addInitScript(WALLET);
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("requestfailed", (q) => errors.push(`failed ${q.url()}`));
    const external = [];
    page.on("request", (q) => { if (!q.url().startsWith(base.replace("/preview/", "")) && !q.url().startsWith("data:") && !q.url().startsWith("blob:")) external.push(q.url()); });
    await page.goto(base);
    await page.waitForFunction(() => window.__pepeRun?.frameTimes.length > 10);
    const loadCalls = await page.evaluate(() => [...window.__walletCalls]);
    check(r, "loading opens no wallet prompt", !loadCalls.some((m) => /requestAccounts|send|sign|switch/i.test(m)), `wallet calls on load: ${JSON.stringify(loadCalls)}`);
    const vh = ctxOpts.viewport.height;
    const boxStart = await page.locator("#start").boundingBox();
    const boxH1 = await page.locator("h1").boundingBox();
    check(r, "first screen shows the game and Start run", boxStart && boxStart.y + boxStart.height <= vh && boxH1.y >= 0, `start bottom ${boxStart?.y + boxStart?.height} / viewport ${vh}`);
    await page.screenshot({ path: `${out}/${name}-first.png` });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(r, "no horizontal scroll", sw <= 0, `overflow ${sw}px`);

    // Start the run
    if (touch) await page.locator("#start").tap(); else { await page.locator("body").click({ position: { x: 5, y: 300 } }).catch(() => {}); await page.keyboard.press("Space"); }
    await page.waitForFunction(() => window.__pepeRun.mode === "running");
    check(r, "a run starts", true, touch ? "tap on Start run" : "Space key");
    await page.waitForTimeout(400);
    // Jump
    const y0 = await page.evaluate(() => window.__pepeRun.state.player.y);
    if (touch) await page.locator("#pad-jump").tap(); else await page.keyboard.press("Space");
    const jumped = await page.waitForFunction(() => window.__pepeRun.state.player.y > 5 || window.__pepeRun.state.jumps > 0, null, { timeout: 2000 }).then(() => true, () => false);
    check(r, "jump answers " + (touch ? "the Jump touch button" : "the keyboard"), jumped && y0 === 0);
    await page.waitForFunction(() => window.__pepeRun.state.player.onGround, null, { timeout: 3000 }).catch(() => {});
    // Duck (held)
    if (touch) await page.locator("#pad-duck").dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", isPrimary: true });
    else await page.keyboard.down("ArrowDown");
    const ducked = await page.waitForFunction(() => window.__pepeRun.state.player.ducking || window.__pepeRun.state.ducks > 0, null, { timeout: 2000 }).then(() => true, () => false);
    if (touch) await page.locator("#pad-duck").dispatchEvent("pointerup", { pointerId: 7, pointerType: "touch", isPrimary: true });
    else await page.keyboard.up("ArrowDown");
    check(r, "duck answers " + (touch ? "the held Duck touch button (synthetic pointer events)" : "the held ↓ key"), ducked);
    if (touch) {
      // Tap on the game itself also jumps.
      await page.waitForFunction(() => window.__pepeRun.state.player.onGround, null, { timeout: 3000 }).catch(() => {});
      const j0 = await page.evaluate(() => window.__pepeRun.state.jumps);
      await page.locator("#screen").tap({ position: { x: 150, y: 60 } });
      const tapJump = await page.waitForFunction((j) => window.__pepeRun.state.jumps > j, j0, { timeout: 2000 }).then(() => true, () => false);
      check(r, "tapping the game jumps", tapJump);
    }
    await page.screenshot({ path: `${out}/${name}-running.png` });
    await page.evaluate(() => { window.__pepeRun.frameTimes.length = 0; });
    // Collision: stop playing and let an obstacle hit.
    await page.waitForFunction(() => window.__pepeRun.mode === "over", null, { timeout: 60000 });
    const ft = frames(await page.evaluate(() => window.__pepeRun.frameTimes));
    r.frameTimes = ft;
    const final = Number(await page.locator("#final").textContent());
    const state = await page.evaluate(() => ({ alive: window.__pepeRun.state.alive, d: Math.floor(window.__pepeRun.state.distance) }));
    check(r, "a collision ends the run with a score", !state.alive && final > 0 && final === state.d, `score ${final} m`);
    await page.screenshot({ path: `${out}/${name}-over.png` });
    const best = Number(await page.locator("#best").textContent());
    await page.reload();
    await page.waitForFunction(() => window.__pepeRun?.frameTimes.length > 5);
    const bestAfter = Number(await page.locator("#best").textContent());
    const ranks = await page.locator("#ranks li").count();
    check(r, "personal best survives a reload", best === final && bestAfter === best && ranks >= 1, `best ${best} -> ${bestAfter}, ${ranks} local ranking row(s)`);
    const reloadCalls = await page.evaluate(() => [...window.__walletCalls]);
    check(r, "reload opens no wallet prompt", !reloadCalls.some((m) => /requestAccounts|send|sign|switch/i.test(m)), JSON.stringify(reloadCalls));

    // Skin selection, then wallet flow
    await page.locator('#skin-grid button[aria-label="Play in practice as Royal"]').click();
    check(r, "Royal skin selectable for practice", (await page.locator("#skin-name").textContent()) === "Royal");
    await page.locator("#connect").click();
    await page.locator("#sheet .wrow", { hasText: "Test Wallet" }).click();
    await page.waitForFunction(() => document.querySelector("#connect").textContent.includes("Switch"));
    check(r, "wallet connects by EIP-6963 and shows the network", (await page.locator("#wallet-box").textContent()).includes("Polygon"));
    await page.locator("#connect").click();
    await page.locator("#sheet .wrow", { hasText: "Switch to Ethereum Mainnet" }).click();
    await page.waitForSelector("#wallet-box .bal", { timeout: 5000 });
    const wtxt = await page.locator("#wallet-box").textContent();
    check(r, "switch to chain 1 and IMD balance read through the wallet", wtxt.includes("1,234.5 IMD") && wtxt.includes("Ethereum Mainnet"), wtxt.replace(/\s+/g, " ").slice(0, 120));
    await page.keyboard.press("Escape");
    const allCalls = await page.evaluate(() => [...window.__walletCalls]);
    check(r, "no transaction, approval or signature request", !allCalls.some((m) => /send|sign|approve/i.test(m)), JSON.stringify([...new Set(allCalls)]));
    await page.screenshot({ path: `${out}/${name}-wallet.png` });
    check(r, "no console errors or failed requests", errors.length === 0, errors.join(" | "));
    check(r, "no third-party requests", external.length === 0, external.join(" "));
    await ctx.close();
  } catch (e) {
    check(r, "scenario completed", false, String(e).slice(0, 300));
  } finally { await browser.close(); }
}

const cpath = chromiumPath();
await scenario(chromium, { executablePath: cpath }, "chromium-desktop-1440", { viewport: { width: 1440, height: 900 } }, false);
await scenario(chromium, { executablePath: cpath }, "chromium-phone-390", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" }, true);
await scenario(chromium, { executablePath: cpath }, "chromium-phone-320", { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, true);
const wk = cachedBrowser("webkit", "pw_run.sh");
if (process.env.E2E_WEBKIT !== "0") await scenario(webkit, wk ? { executablePath: wk } : {}, "webkit-phone-390", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, true);

server.close();
writeFileSync(`${out}/result.json`, JSON.stringify(results, null, 2));
for (const r of results.runs) {
  console.log(`\n${r.name}${r.frameTimes ? `  frames: ${JSON.stringify(r.frameTimes)}` : ""}`);
  for (const c of r.checks) console.log(`  ${c.ok ? "PASS" : "FAIL"} ${c.name}${c.detail ? `  (${c.detail})` : ""}`);
}
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
