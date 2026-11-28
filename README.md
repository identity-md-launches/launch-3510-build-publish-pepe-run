# PEPE RUN

**RUN. SURVIVE. WIN.** A free pixel-art endless runner for peperun.imd.site: auto-run, jump, duck, live distance and speed, a personal best, 22 skins, local rankings and achievements, a shareable score card, and a read-only wallet view of the IMD balance. Static site: `dist/` is the finished export, with relative asset URLs (`./assets/…`), so it works at a gateway subpath or an ENS name.

Nothing here is live or paid. No PEPE RUN game contract is deployed. The site sends no transaction, approval or signature request. Prices, the jackpot and the weekly contest appear only as planned rules in the FAQ. PEPE RUN claims no affiliation, endorsement or licence for the Pepe character.

## Known gaps (read first)

- **Upstream engine and media are not included.** The brief requires `game/engine.mjs` (unchanged) and the six media packs under `media/` from `identity-md-launches/goal-3502-build-audit-deploy-pepe` at commit `bddb39f58e88db884565d1c0c6ee9106f536a2f4`. The build machine had no working network. Every request through its proxy failed, retried up to 2026-11-28 (`git ls-remote https://github.com/…` gave `fatal: unable to access …: Proxy CONNECT aborted`; `curl` to registry.npmjs.org, github.com and codeload.github.com gave `curl: (56) Proxy CONNECT aborted`). So the game runs on the site's own engine, `src/engine.ts`: deterministic, 60 ticks per second, seeded. It also uses its own procedural pixel art and synthesized sounds. These follow the brief's rules: character frames are anchored at (32,60) with one sheet row per skin; obstacles are drawn at native size on their collision rectangle; worlds start at 0, 400 and 1000 m, and the last one stays; engine events map to named sound cues. They are **not** the upstream files. Swapping them in needs the upstream `engine.mjs` API, the sprite sheets, and the `characters.json`, `backgrounds.json` and `cues.json` data. None of that could be read.
- **No `tsc` typecheck.** npm was unreachable, so TypeScript could not be installed. `npm run typecheck` runs `tsc --noEmit` with the committed `tsconfig.json` once TypeScript is installed (`npm i -D typescript`). Until then it exits 2 with that message. `npm run check` is the offline substitute. It is a syntax-and-wiring check, not a type check.

## Install, preview, rebuild

Requires Node 22.13 or later (built and tested with Node 24.21). There are no runtime or build dependencies: the build uses Node's built-in `module.stripTypeScriptTypes` to turn `src/*.ts` into browser ES modules.

```sh
npm install          # nothing to download; keeps package-lock.json in sync
npm run build        # src/ + public/ -> dist/ (index.html, assets/*.js, assets/styles.css, favicon.svg, og.png)
npm run preview      # serves dist/ at http://127.0.0.1:4173/preview/ (Ctrl+C to stop)
npm run check        # TypeScript strips cleanly, built modules parse, every import resolves to an export
npm test             # engine unit tests (node --test)
npm run test:e2e     # browser checks of dist/ (needs Playwright; see tests/pw.mjs)
node scripts/make-og.mjs   # regenerate public/og.png from the score-card renderer (needs Playwright)
```

Commit `dist/` after every rebuild: the publisher serves the committed export and does not rebuild.

## Layout

| Path | What it is |
| --- | --- |
| `src/index.html` | The single page: header, game stage, skins, rankings, contest status, token, FAQ, dialogs |
| `src/styles.css` | Design tokens and all styles (see `DESIGN.md`) |
| `src/engine.ts` | Deterministic 60-tick engine: physics, hitboxes, spawns, worlds, Royal life |
| `src/main.ts` | Game loop (fixed 60 Hz steps, interpolated rendering on every animation frame), input, UI |
| `src/skins.ts` | 22 skins, pixel-art frames (64x64, anchor 32,60), cosmetic effects |
| `src/world.ts` | Three worlds, parallax backgrounds, obstacle sprites at collision size |
| `src/audio.ts` | Event-to-cue map and WebAudio synth cues |
| `src/store.ts` | Device-local best, rankings, achievements, profile (localStorage `pepe-run:v1`) |
| `src/wallet.ts` | EIP-6963 discovery, connect, network, switch to chain 1, IMD `balanceOf` via the wallet |
| `src/share.ts` | 1200x630 score card |
| `public/` | `favicon.svg`, `og.png` |
| `scripts/` | `build.mjs`, `check.mjs`, `typecheck.mjs`, `preview.mjs`, `make-og.mjs` |
| `tests/` | `engine.test.ts` (unit), `e2e.mjs` + `pw.mjs` (browser) |

## Controls

Space, ↑ or W jumps; hold ↓ or S to duck (in the air it pulls you down faster). On touch: tap the game or the Jump button; hold Duck. Space or a tap on the game starts a run.

## Wallet

The Connect control lists the wallets that announce themselves by EIP-6963 (MetaMask and Rabby first, by their own names and icons). On a phone browser with no wallet, it offers "Open in MetaMask" and says to open the page in Rabby's in-app browser. Connected, it shows the short address and the network. It offers "Switch to Ethereum Mainnet" (`wallet_switchEthereumChain`, chain 1), and reads `balanceOf` on IMD `0xD34a99Bc0f67aE1bbd63C660e6d0b0dd03E263B7` (18 decimals) through the wallet's own provider. Loading the page never calls `eth_requestAccounts`. A remembered wallet is restored with `eth_accounts`, which opens no prompt. There is no Coinbase Smart Wallet or WalletConnect row: the brief names MetaMask and Rabby, and adding those connectors would need SDK packages that could not be installed offline.

## Validation (worker-side, 2026-11-28)

Full record: `artifacts/validation.md`. Summary of commands run on the final source:

| Command | Result |
| --- | --- |
| `npm run build` | passed: 8 modules into `dist/` (about 143 KB total) |
| `npm run check` | passed |
| `npm run typecheck` | **not run**: TypeScript not installable offline (exit 2 with the install hint) |
| `npm test` | 11 of 11 passed (determinism, collision ends a run, fairness on 20 seeds to 1500 m, spawn gaps, duck vs flyer, jump, worlds at 0/400/1000 m, speed curve, Royal life without stacking, shared hitboxes) |
| `node tests/e2e.mjs` | 63 of 63 passed in Chromium 1440, 390 and 320 and WebKit 390: a run starts, jump and duck answer keys and touch, a collision ends the run with a score, the best survives a reload, no wallet prompt on load or reload, wallet connect, switch and balance with a test EIP-6963 provider, no console errors, no third-party requests |
| taste@1 probe | 15 of 16 passed. `casing` flags the brief's own all-caps slogan, kept as written |

Measured frame times, headless, during a run (rAF deltas): Chromium 1440 median 16.7 ms, p95 16.7, max 16.8 (59.9 fps). Chromium 390 median 16.7, p95 16.8, max 50 (one spike). Chromium 320 median 16.7, max 16.8. WebKit 390 median 16, p95 17, max 24. Each sample covers about 100 to 120 frames of one short run. These are headless numbers, not physical-device measurements.
