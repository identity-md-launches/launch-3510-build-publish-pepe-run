# PEPE RUN

**RUN. SURVIVE. WIN.** PEPE RUN is a free pixel-art endless runner for peperun.imd.site. It has auto-run, jump and duck, live distance and speed, a personal best, 22 skins, local rankings and achievements, a shareable score card, and a read-only wallet view of the IMD balance. It is a static site. `dist/` is the finished export and uses relative URLs (`./assets/…`, `./media/…`), so it works at a gateway subpath or an ENS name.

Nothing here is live or paid. No PEPE RUN game contract is deployed. The site sends no transaction, approval or signature request. Prices, the jackpot and the weekly contest appear only as planned rules in the FAQ. PEPE RUN claims no affiliation, endorsement or licence for the Pepe character.

## Pinned inputs

All of these come from `identity-md-launches/goal-3502-build-audit-deploy-pepe` at commit `bddb39f58e88db884565d1c0c6ee9106f536a2f4`. Every file was checked against that commit's git blob SHA (34 of 34 matched).

- `game/engine.mjs` is the deterministic 60-tick engine, unchanged. Its sha256 is `74dc0e15…02485`. `scripts/build.mjs` refuses to build if the file differs, then copies it byte for byte to `dist/assets/engine.mjs`. `game/engine.d.mts` adds type declarations only. `game/ENGINE.md` is the upstream rules document.
- `media/` holds all six packs, complete: characters, backgrounds, obstacles, logo, music and sfx. Each keeps its README or provenance file, its generator sources and its checkers. The build copies the runtime files into `dist/media/`: the atlases and their JSON, `cues.wav` with `cues.json`, `run.ogg`, and `logo.png`/`logo.svg`.

How the site uses them:

- **Engine.** Each run calls `createRun(seed, royal)`, where the seed is a uint32 from `crypto.getRandomValues` and `royal` is true only for the Royal skin. The game then calls `stepRun(state, buttons)` once per 1/60 s tick, using a fixed-step accumulator on `requestAnimationFrame`. `buttons` is the held mask: 1 for jump, 2 for duck. A press that starts and ends between two ticks still reaches the engine for one tick. A run starts at 7 m/s. The engine's player box is 32×44 px standing and 32×24 ducking.
- **Drawing.** One logical canvas pixel equals one engine pixel (20 mm). The ground line is at y=220 and the runner's leading edge at x=104.
  - **Characters:** cells come from the chosen skin's row in `characters.json`. Each 64×64 cell is drawn at native size, with the anchor (32,60) on the centre of the engine box at ground level. Frames follow the manifest: run 4×90 ms, faster with speed but never under 45 ms per frame; duck 2×110 ms; jump-rise while rising and jump-fall while falling.
  - **Obstacles:** the engine's collision rectangle is always drawn as a tinted field with a 1 px outline. The atlas cell is drawn at native size with its recorded anchor on that rectangle: ground hazards bottom-centre on the ground, the gate top-centre on the rectangle's top. It is never stretched. The runner's engine box is outlined faintly.
  - **Worlds:** worlds come from `startDistanceMeters` in `backgrounds.json` (0, 400 and 1000 m), and the last one stays. The far, mid and near layers scroll at the manifest ratios.
- **Sound.** Engine state changes map to the cue names in `cues.json`:
  - `menu`: a run starts
  - `jump` and `landing`
  - `duck`: entering a duck
  - `milestone`: every 100 m and at each world change
  - `revive`: the Royal save
  - `death`

  `run.ogg` loops during a run. The header sound button turns cues and music on and off together. No audio is fetched until a gesture unlocks it.
- **Logo.** `media/logo/logo.png` is the header brand mark. `logo.svg` and `logo.png` are the favicons.

## Install, preview, rebuild

You need Node 22.13 or later; this build was made with Node 24. The site has no runtime dependencies. The build uses Node's built-in `module.stripTypeScriptTypes` to turn `src/*.ts` into browser ES modules. The dev dependencies are `typescript` and `@types/node`, used for the typecheck.

```sh
npm install          # dev dependencies (typescript, @types/node) from package-lock.json
npm run build        # src/ + public/ + game/engine.mjs + media runtime files -> dist/
npm run preview      # serves dist/ at http://127.0.0.1:4173/preview/ (Ctrl+C to stop)
npm run typecheck    # tsc --noEmit for the site (DOM) and for tests/ (Node)
npm run check        # TypeScript strips cleanly, built modules parse, every import resolves
npm test             # unit tests (node --test tests/engine.test.ts)
npm run test:e2e     # browser checks of dist/ (needs Playwright; see tests/pw.mjs)
node scripts/make-og.mjs   # regenerate public/og.png from the score-card renderer, then build again
```

Commit `dist/` after every rebuild. The publisher serves the committed export and does not rebuild it.

## Layout

| Path | What it is |
| --- | --- |
| `game/` | Pinned `engine.mjs` (unchanged), `ENGINE.md`, `engine.d.mts` (types only) |
| `media/` | The six pinned media packs, unchanged |
| `src/index.html` | The single page: header, game stage, skins, rankings, contest status, token, FAQ, dialogs |
| `src/styles.css` | Design tokens and all styles (see `DESIGN.md`) |
| `src/main.ts` | Game loop, input, UI, wallet UI |
| `src/media.ts` | Loads the manifests and atlases |
| `src/skins.ts` | Skins from `characters.json`, frame choice, anchored drawing |
| `src/world.ts` | Worlds, parallax, obstacles and collision rectangles |
| `src/audio.ts` | Cue sprite slices from `cues.json`, music loop |
| `src/store.ts` | Device-local best, rankings, achievements, profile (localStorage `pepe-run:v1`) |
| `src/wallet.ts` | EIP-6963 discovery, connect, network, switch to chain 1, IMD `balanceOf` via the wallet |
| `src/share.ts` | The 1200×630 score card, built from a captured run result |
| `public/og.png` | Share image |
| `scripts/` | `build.mjs`, `check.mjs`, `typecheck.mjs`, `preview.mjs`, `make-og.mjs` |
| `tests/` | `engine.test.ts` (unit), `e2e.mjs` + `pw.mjs` (browser) |

## Controls

- **Keyboard:** Space, ↑ or W jumps; hold it for a higher jump, because the engine cuts the rise when you release. Hold ↓ or S to duck; in the air, ducking pulls you down faster. Space also starts a run.
- **Touch:** tap the scene or the Jump pad to jump, and hold Duck to duck.
- **Focused pads:** Enter or Space works on whichever pad has focus. Duck holds from key press to release. Jump jumps during a run, and starts or retries between runs.

A skin chosen in the gallery during a run applies from the next run. The score card describes the run that earned it: skin, world, best and the saved runner name, all captured when the run ends.

## Wallet

The Connect control lists wallets that announce themselves by EIP-6963, with MetaMask and Rabby first. On a phone browser with no wallet, it offers "Open in MetaMask" and says to open the page in Rabby's in-app browser.

Once connected, it shows the address and network and offers "Switch to Ethereum Mainnet" (`wallet_switchEthereumChain` to `0x1`). A declined switch is explained next to the button that was used, and that button stays available. On chain 1 it reads `balanceOf` (selector `0x70a08231`) on IMD `0xD34a99Bc0f67aE1bbd63C660e6d0b0dd03E263B7` (18 decimals) through the wallet. Only a single 32-byte word is accepted as a balance. An empty (`0x`) or malformed result shows a read error instead of 0 IMD.

Loading the page never calls `eth_requestAccounts`. A remembered wallet is restored with `eth_accounts`, which opens no prompt. There is no Coinbase Smart Wallet row, because the brief names MetaMask and Rabby.

## Validation (worker-side, 2026-11-28, final source)

| Command | Result |
| --- | --- |
| `npm run build` | passed: 8 modules plus the engine and media into `dist/` (1,319,766 bytes, mostly `run.ogg` and `cues.wav`) |
| `npm run typecheck` | passed (`tsc --noEmit`, TypeScript 5.9, site and tests projects) |
| `npm run check` | passed |
| `npm test` | 9 of 9 passed. Covered: engine bytes match the pinned sha256; 7 m/s start and 32×44 / 32×24 hitboxes for skins 0 to 20; seed 0 with no input dies at 30 m on tick 251; Royal saves once, keeps distance and doesn't stack; held jump and duck masks work; worlds start at 0/400/1000 m and the last stays; the atlas has 22 skins with anchor (32,60); obstacle anchors and the seven cue names exist; `balanceOf` decoding rejects empty data |
| `node tests/e2e.mjs` (Chromium 1440×900, 390×844 touch, 320×640 touch, plus regression scenarios) | all checks passed. The core path covers: a run starts; jump and duck answer keys and touch; a collision ends the run with a score; the best survives a reload; no wallet prompt on load or reload; the pinned atlases, manifests and logo load; the cue sprite and music load after the first gesture; the HUD starts at 7.0 m/s; wallet connect, switch and balance work with a test EIP-6963 provider; no transaction, approval or signature request; no console errors or failed requests; no third-party requests |
| e2e regression scenarios | Covered: all 22 atlas skins in the gallery; no IMD price outside the FAQ; the skins intro discloses Royal's practice life; the phone nav row is visible; the touch hint sits below the pads; Space on a focused Duck pad ducks without jumping; Enter on a focused Jump pad retries; focus stays in the wallet dialog when a run ends behind it and Escape closes it; the result text clears the buttons at 320 and 390; the score card keeps the run's skin after a gallery change and shows the runner name; a declined switch is explained in the Token section; an empty `eth_call` shows an error; the Royal life is used at 320 wide and the run continues |
| taste@1 probe (`.imd/reads/skills/design-critic/scripts/taste.mjs`) | 15 of 16 passed. `casing` flags `#hero-title` "RUN. SURVIVE. WIN.", which is the brief's own slogan and is kept as written. The 390 first screen shows the header with its nav row, the hero, the stage and Start run |

Frame times were measured headless during a run, as `requestAnimationFrame` deltas over about 190 to 200 frames each:

| Viewport | Median | p95 | p99 | Max | fps |
| --- | --- | --- | --- | --- | --- |
| Chromium 1440 | 16.7 ms | 16.7 | 16.8 | 16.8 | 59.9 |
| Chromium 390 | 16.7 ms | 16.7 | 16.8 | 33.4 (one spike) | 59.9 |
| Chromium 320 | 16.7 ms | 16.7 | 16.8 | 16.8 | 59.9 |

### Limitations

- These are headless Chromium numbers, not measurements on a physical device. WebKit was not run this round, because the cached WebKit build doesn't match the installed Playwright.
- Safari versions without Ogg Vorbis support skip the music; the cues (WAV) still play.
- The hitbox outlines are always drawn. They are part of "draw what collides", not a debug toggle.
- The design review against Better Interface covered all six domains (accessibility, layout, writing, typography, colors, UI) in code and through the e2e and probe renders. Contrast ratios were not measured one by one.
