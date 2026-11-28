// Static checks available offline: every TypeScript file must strip cleanly, every built module
// must parse as an ES module, and every import must resolve to a built file and named export.
import { stripTypeScriptTypes } from "node:module";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
let fail = 0;
for (const dir of ["src", "tests"]) {
  for (const f of readdirSync(join(root, dir))) {
    if (!f.endsWith(".ts")) continue;
    try { stripTypeScriptTypes(readFileSync(join(root, dir, f), "utf8"), { mode: "strip" }); }
    catch (e) { fail++; console.error(`${dir}/${f}: ${e.message}`); }
  }
}
const assets = join(root, "dist", "assets");
for (const f of readdirSync(assets).filter((f) => f.endsWith(".js"))) {
  const p = join(assets, f);
  try { execFileSync(process.execPath, ["--check", p], { stdio: "pipe" }); }
  catch (e) { fail++; console.error(`dist/assets/${f}: ${e.stderr}`); }
  const code = readFileSync(p, "utf8");
  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']\.\/([\w-]+\.js)["']/g)) {
    const target = join(assets, m[2]);
    if (!existsSync(target)) { fail++; console.error(`${f}: missing ${m[2]}`); continue; }
    const tcode = readFileSync(target, "utf8");
    for (const raw of m[1].split(",")) {
      const name = raw.trim().split(/\s+as\s+/)[0];
      if (!name) continue;
      const re = new RegExp(`export\\s+(?:const|let|function|async function|class)\\s+${name}\\b`);
      if (!re.test(tcode)) { fail++; console.error(`${f}: ${m[2]} has no export ${name}`); }
    }
  }
}
console.log(fail ? `check failed: ${fail} problem(s)` : "check passed: TypeScript strips cleanly, modules parse, imports resolve");
process.exit(fail ? 1 : 0);
