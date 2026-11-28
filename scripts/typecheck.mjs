// Runs tsc --noEmit when the TypeScript compiler is installed (npm i -D typescript).
// The build itself needs no compiler: Node strips the types (scripts/build.mjs).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const require = createRequire(import.meta.url);
let tsc;
try { tsc = require.resolve("typescript/bin/tsc"); } catch {
  console.error("typecheck not run: the TypeScript compiler is not installed. Install it with `npm i -D typescript`, then run `npm run typecheck` again.");
  process.exit(2);
}
execFileSync(process.execPath, [tsc, "--noEmit", "-p", "."], { stdio: "inherit" });
console.log("typecheck passed");
