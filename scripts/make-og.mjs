// Regenerates public/og.png (1200x630) with the score-card renderer and the pinned character atlas.
// Needs Playwright (see tests/pw.mjs); run after `npm run build`, then build again.
import { writeFileSync } from "node:fs";
import { serve } from "./preview.mjs";
import { loadPlaywright, chromiumPath } from "../tests/pw.mjs";

const { chromium } = await loadPlaywright();
const server = await serve(0);
const browser = await chromium.launch({ executablePath: chromiumPath() });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/preview/`);
  await page.waitForFunction(() => window.__pepeRun?.frameTimes.length > 2);
  const data = await page.evaluate(async () => {
    const { loadMedia } = await import("./assets/media.js");
    const { drawCard } = await import("./assets/share.js");
    const media = await loadMedia();
    const s = media.chars.skins.find((k) => k.id === "classic");
    const c = document.createElement("canvas");
    drawCard(c, media, { d: 0, skin: { id: s.id, name: s.name, tier: "free", row: s.row, blurb: "", perk: "" }, world: "Lily Marsh", best: 0, name: "", royal: false });
    // The share image is a teaser, not a score: replace the distance line.
    const g = c.getContext("2d");
    g.fillStyle = "#07080a"; g.fillRect(60, 250, 720, 260);
    g.fillStyle = "#f5c542"; g.font = "800 72px system-ui, sans-serif"; g.fillText("Free practice", 72, 360);
    g.fillStyle = "#c9d1c4"; g.font = "400 34px system-ui, sans-serif"; g.fillText("Jump, duck and beat your best distance.", 72, 430);
    return c.toDataURL("image/png");
  });
  writeFileSync(new URL("../public/og.png", import.meta.url), Buffer.from(data.split(",")[1], "base64"));
  console.log("wrote public/og.png");
} finally { await browser.close(); server.close(); }
