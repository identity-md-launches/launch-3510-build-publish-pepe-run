// Production build with no dependencies: Node's built-in TypeScript type stripping
// (module.stripTypeScriptTypes, Node >= 22.13) turns src/*.ts into browser ES modules in dist/assets.
import { stripTypeScriptTypes } from "node:module";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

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
  if (/from\s+["'](?!\.\/)/.test(js)) throw new Error(`${f}: non-relative import found`);
  writeFileSync(join(out, "assets", f.replace(/\.ts$/, ".js")), js);
  files++;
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
