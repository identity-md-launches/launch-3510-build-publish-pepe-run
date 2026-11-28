// Production build with no dependencies: Node's built-in TypeScript type stripping
// (module.stripTypeScriptTypes, Node >= 22.13) turns src/*.ts into browser ES modules in dist/assets.
import { stripTypeScriptTypes } from "node:module";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const root = new URL("..", import.meta.url).pathname;
const src = join(root, "src");
const out = join(root, "dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });

let files = 0;
for (const f of readdirSync(src)) {
  if (!f.endsWith(".ts")) continue;
  const code = readFileSync(join(src, f), "utf8");
  let js = stripTypeScriptTypes(code, { mode: "strip" });
  // Relative .ts specifiers become .js; nothing outside ./ is imported.
  js = js.replace(/(from\s+["']\.\/[\w-]+)\.ts(["'])/g, "$1.js$2");
  // The pinned engine is imported from game/ and shipped beside the modules, byte for byte.
  js = js.replace(/from\s+["']\.\.\/game\/engine\.mjs["']/g, 'from "./engine.mjs"');
  if (/from\s+["'](?!\.\/)/.test(js)) throw new Error(`${f}: non-relative import found`);
  writeFileSync(join(out, "assets", f.replace(/\.ts$/, ".js")), js);
  files++;
}
// game/engine.mjs, unchanged: verified against the sha256 of the file at the pinned commit.
const ENGINE_SHA256 = "74dc0e15dc83284b3d7a518866137be0deb1015e67d6fb42357e5fdeb8602485";
const engine = readFileSync(join(root, "game", "engine.mjs"));
const engineSha = createHash("sha256").update(engine).digest("hex");
if (engineSha !== ENGINE_SHA256) throw new Error(`game/engine.mjs differs from the pinned engine (sha256 ${engineSha})`);
writeFileSync(join(out, "assets", "engine.mjs"), engine);
// Runtime files of the six pinned media packs (sources, checkers and previews stay in media/).
const MEDIA_RUNTIME = [
  "characters/characters.json", "characters/characters.png",
  "backgrounds/backgrounds.json", "backgrounds/backgrounds.png",
  "obstacles/obstacles.json", "obstacles/obstacles.png",
  "sfx/cues.json", "sfx/cues.wav",
  "music/run.ogg",
  "logo/logo.png", "logo/logo.svg",
];
for (const f of MEDIA_RUNTIME) {
  mkdirSync(join(out, "media", f, ".."), { recursive: true });
  cpSync(join(root, "media", f), join(out, "media", f));
}
cpSync(join(src, "styles.css"), join(out, "assets", "styles.css"));
cpSync(join(src, "index.html"), join(out, "index.html"));
cpSync(join(root, "public"), out, { recursive: true });

const html = readFileSync(join(out, "index.html"), "utf8");
for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const u = m[1];
  if (/^(https?:|mailto:)/.test(u)) continue;
  if (!u.startsWith("./")) throw new Error(`index.html: non-relative URL ${u}`);
  statSync(join(out, u)); // throws if a local asset is missing
}
let bytes = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else bytes += s.size; } };
walk(out);
console.log(`built ${files} modules into dist/ (${bytes} bytes)`);
