// Regenerates public/og.png (1200x630) from the score-card renderer. Needs Playwright; run after a build.
import { writeFileSync } from "node:fs";
import { serve } from "./preview.mjs";
import { loadPlaywright, chromiumPath } from "../tests/pw.mjs";

const { chromium } = await loadPlaywright();
const server = await serve(0);
const browser = await chromium.launch({ executablePath: chromiumPath() });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/preview/`);
  const data = await page.evaluate(async () => {
    const { drawCard } = await import("./assets/share.js");
    const { SKINS } = await import("./assets/skins.js");
    const c = document.createElement("canvas");
    drawCard(c, { distance: null, best: 0, skin: SKINS.find((s) => s.id === "royal"), world: "" });
    return c.toDataURL("image/png");
  });
  writeFileSync(new URL("../public/og.png", import.meta.url), Buffer.from(data.split(",")[1], "base64"));
  console.log("wrote public/og.png");
} finally { await browser.close(); server.close(); }
