import {
  ANCHOR_X, ANCHOR_Y, DT, GROUND_SCREEN_Y, PLAYER_X, PX_PER_M, VIEW_H, VIEW_W,
  createGame, score, step, type GameState,
} from "./engine.ts";
import { SKINS, drawFx, frameCanvas, skinById, type Pose, type Skin } from "./skins.ts";
import { WORLDS, drawObstacle, drawWorld } from "./world.ts";
import { EVENT_CUES, play, setMuted, unlockAudio } from "./audio.ts";
import { ACHIEVEMENTS, load, recordRun, save } from "./store.ts";
import { cardText, drawCard } from "./share.ts";
import {
  ETHERSCAN_TOKEN, MAINNET, chainName, connect, discover, formatUnits, found, imdBalance,
  isMobileBrowser, metamaskLink, onFound, restore, short, switchToMainnet, type Detail, type Session,
} from "./wallet.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};

const saved = load();
setMuted(saved.muted);
let skin: Skin = skinById(saved.skin);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Canvas ---------- */
const canvas = $<HTMLCanvasElement>("screen");
const ctx = canvas.getContext("2d", { alpha: false })!;
let scale = 1;
function resize(): void {
  const cssW = canvas.clientWidth || VIEW_W;
  scale = Math.max(1, Math.round((cssW * (window.devicePixelRatio || 1)) / VIEW_W));
  canvas.width = VIEW_W * scale;
  canvas.height = VIEW_H * scale;
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(resize).observe(canvas);
resize();

/* ---------- Game state ---------- */
const stage = $("game");
type Mode = "idle" | "running" | "over";
let mode: Mode = "idle";
let game: GameState | null = null;
let prevDistance = 0;
let jumpQueued = false;
let duckKey = false;
let duckPad = false;
let overAt = 0;
let lastFrame = 0;
let acc = 0;
let idleT = 0;
let hudCounter = 0;
const frameTimes: number[] = [];

const test = { get mode() { return mode; }, get state() { return game; }, frameTimes };
(window as unknown as { __pepeRun: typeof test }).__pepeRun = test;

function startRun(): void {
  unlockAudio();
  play("start");
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
  game = createGame({ seed, extraLives: skin.tier === "royal" ? 1 : 0 });
  prevDistance = 0;
  jumpQueued = false;
  mode = "running";
  stage.dataset.mode = mode;
  acc = 0;
  $("start-panel").hidden = true;
  $("over-panel").hidden = true;
  $("game").focus({ preventScroll: true });
  announce(`Run started as ${skin.name}.`);
}

function endRun(s: GameState): void {
  mode = "over";
  stage.dataset.mode = mode;
  overAt = performance.now();
  const d = score(s);
  const prevBest = saved.best;
  const unlocked = recordRun(saved, { d, skin: skin.id, at: Date.now(), royal: skin.tier === "royal" }, s.jumps, s.ducks, s.livesUsed);
  const isBest = d > prevBest;
  if (isBest) play("best");
  $("final").textContent = String(d);
  const names = unlocked.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name).filter(Boolean);
  $("best-note").textContent = (isBest ? (prevBest ? `New personal best, up from ${prevBest} m.` : "First personal best set.") : `Personal best ${saved.best} m.`)
    + (names.length ? ` Unlocked: ${names.join(", ")}.` : "");
  $("over-panel").hidden = false;
  $<HTMLButtonElement>("again").focus({ preventScroll: true });
  announce(`Run over. ${d} metres. ${isBest ? "New personal best." : `Best ${saved.best} metres.`}`);
  renderBest();
  renderRanks();
  renderAchievements();
  renderStats();
}

const announce = (t: string): void => { $("announce").textContent = t; };

/* ---------- Loop ---------- */
function frame(now: number): void {
  if (lastFrame) {
    const dt = now - lastFrame;
    frameTimes.push(dt);
    if (frameTimes.length > 1200) frameTimes.shift();
    if (mode === "running" && game) {
      acc += Math.min(dt / 1000, 0.25);
      while (acc >= DT && game.alive) {
        prevDistance = game.distance;
        const events = step(game, { jump: jumpQueued, duck: duckKey || duckPad });
        jumpQueued = false;
        for (const e of events) {
          play(EVENT_CUES[e]);
          if (e === "world") toast(WORLDS[game.world]!.name);
          if (e === "life") toast("Royal life used");
        }
        acc -= DT;
      }
      if (!game.alive) endRun(game);
    } else if (!reduceMotion.matches) {
      idleT += dt / 1000;
    }
  }
  lastFrame = now;
  render(mode === "running" ? acc / DT : 1);
  if (++hudCounter % 6 === 0 || mode !== "running") updateHud();
  requestAnimationFrame(frame);
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const snap = (v: number): number => Math.round(v * scale) / scale;

function render(alpha: number): void {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const s = game;
  const wi = s?.world ?? 0;
  const travel = s ? lerp(prevDistance, s.distance, alpha) * PX_PER_M : idleT * 60;
  drawWorld(ctx, wi, travel);
  let y = 0;
  let pose: Pose = "run0";
  let tick = Math.floor(idleT * 60);
  let ducking = false;
  if (s) {
    for (const o of s.obstacles) drawObstacle(ctx, wi, o, snap(lerp(o.prevX, o.x, alpha)));
    y = lerp(s.player.prevY, s.player.y, alpha);
    tick = s.tick;
    ducking = s.player.ducking;
    const runFrame = Math.floor((s.distance * 2.2) % 4);
    pose = !s.alive ? "dead" : ducking ? "duck" : !s.player.onGround ? "jump" : (["run0", "run1", "run2", "run3"] as const)[runFrame]!;
    if (s.invuln > 0 && Math.floor(s.invuln / 4) % 2 === 0) return;
  } else if (!reduceMotion.matches) {
    pose = (["run0", "run1", "run2", "run3"] as const)[Math.floor(idleT * 8) % 4]!;
  }
  const ax = PLAYER_X;
  const ay = GROUND_SCREEN_Y - y;
  drawFx(ctx, skin, ax, ay, tick, ducking);
  ctx.drawImage(frameCanvas(skin, pose, tick), snap(ax - ANCHOR_X), snap(ay - ANCHOR_Y));
}

let toastTimer = 0;
function toast(text: string): void {
  const el = $("world-toast");
  el.textContent = text;
  el.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 1600);
}

function updateHud(): void {
  const s = game;
  $("hud-dist").textContent = String(s ? score(s) : 0);
  $("hud-speed").textContent = (s?.speed ?? 12).toFixed(0);
  $("hud-best").textContent = String(saved.best);
}

/* ---------- Input ---------- */
const JUMP_KEYS = new Set(["Space", "ArrowUp", "KeyW"]);
const DUCK_KEYS = new Set(["ArrowDown", "KeyS"]);
const isControl = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && !!t.closest("button, a, input, textarea, select, summary, [role='tab']");

window.addEventListener("keydown", (e) => {
  if (!$("sheet-bg").hidden || !$("card-bg").hidden) return;
  if (mode === "running") {
    if (JUMP_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) jumpQueued = true; }
    else if (DUCK_KEYS.has(e.code)) { e.preventDefault(); duckKey = true; }
    return;
  }
  if (JUMP_KEYS.has(e.code) && !e.repeat && !isControl(e.target)) {
    if (mode === "over" && performance.now() - overAt < 500) return;
    e.preventDefault();
    startRun();
  }
});
window.addEventListener("keyup", (e) => { if (DUCK_KEYS.has(e.code)) duckKey = false; });
window.addEventListener("blur", () => { duckKey = false; duckPad = false; });

stage.addEventListener("pointerdown", (e) => {
  if (isControl(e.target)) return;
  e.preventDefault();
  if (mode === "running") jumpQueued = true;
  else if (mode === "idle") startRun();
});
stage.addEventListener("contextmenu", (e) => e.preventDefault());

const padJump = $<HTMLButtonElement>("pad-jump");
const padDuck = $<HTMLButtonElement>("pad-duck");
padJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (mode === "running") jumpQueued = true;
  else if (mode === "idle" || performance.now() - overAt > 500) startRun();
});
padJump.addEventListener("click", (e) => { if (e.detail === 0 && mode === "running") jumpQueued = true; });
const duckOn = (e: PointerEvent): void => {
  e.preventDefault();
  duckPad = true;
  padDuck.dataset.held = "true";
  try { padDuck.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
};
const duckOff = (): void => { duckPad = false; padDuck.dataset.held = "false"; };
padDuck.addEventListener("pointerdown", duckOn);
padDuck.addEventListener("pointerup", duckOff);
padDuck.addEventListener("pointercancel", duckOff);
padDuck.addEventListener("lostpointercapture", duckOff);
for (const b of [padJump, padDuck]) b.addEventListener("contextmenu", (e) => e.preventDefault());

$("start").addEventListener("click", startRun);
$("again").addEventListener("click", () => { if (performance.now() - overAt > 400) startRun(); });
if (matchMedia("(pointer: coarse)").matches) $("hint").textContent = "Tap the game or Jump, hold Duck";

const soundBtn = $("sound");
const syncSound = (): void => {
  soundBtn.setAttribute("aria-pressed", String(!saved.muted));
  soundBtn.setAttribute("aria-label", saved.muted ? "Sound off" : "Sound on");
};
soundBtn.addEventListener("click", () => {
  saved.muted = !saved.muted;
  setMuted(saved.muted);
  if (!saved.muted) unlockAudio();
  save(saved);
  syncSound();
});
syncSound();

/* ---------- Skins ---------- */
let tab: "shop" | "inv" = "shop";
const previews: { c: HTMLCanvasElement; s: Skin }[] = [];
function renderSkins(): void {
  const grid = $("skin-grid");
  grid.textContent = "";
  previews.length = 0;
  $("tab-note").textContent = tab === "shop"
    ? "Planned prices: permanent skin 5 IMD, Royal 10 IMD (one week). Purchases are not live."
    : "You own Classic. Every other skin is unlocked for free practice only.";
  for (const s of SKINS) {
    const li = document.createElement("li");
    li.className = "skin";
    li.dataset.tier = s.tier;
    li.dataset.selected = String(s.id === skin.id);
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    c.setAttribute("aria-hidden", "true");
    previews.push({ c, s });
    const h = document.createElement("h3");
    h.textContent = s.name;
    const p = document.createElement("p");
    p.textContent = s.blurb;
    const price = document.createElement("p");
    price.className = "price";
    if (tab === "shop") price.textContent = s.tier === "free" ? "Free" : s.tier === "royal" ? "Planned 10 IMD, one week. Not on sale." : "Planned 5 IMD, permanent. Not on sale.";
    else price.textContent = s.tier === "free" ? "Owned" : "Practice only";
    const b = document.createElement("button");
    b.type = "button";
    b.className = s.id === skin.id ? "btn btn-ghost" : s.tier === "royal" ? "btn btn-gold" : "btn btn-primary";
    b.textContent = s.id === skin.id ? "Selected" : "Play in practice";
    b.setAttribute("aria-pressed", String(s.id === skin.id));
    b.setAttribute("aria-label", `${s.id === skin.id ? "Selected" : "Play in practice as"} ${s.name}`);
    b.addEventListener("click", () => selectSkin(s));
    li.append(c, h, p, price, b);
    grid.append(li);
  }
  drawPreviews(0);
}
function selectSkin(s: Skin): void {
  skin = s;
  saved.skin = s.id;
  save(saved);
  $("skin-name").textContent = s.name;
  renderSkins();
  announce(`${s.name} selected for practice.`);
  if (mode !== "running") {
    $("game").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
  }
}
function drawPreviews(t: number): void {
  const pose: Pose = reduceMotion.matches ? "run0" : (["run0", "run1", "run2", "run3"] as const)[Math.floor(t / 8) % 4]!;
  for (const { c, s } of previews) {
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = "#0b0e12";
    g.fillRect(0, 61, 64, 3);
    drawFx(g, s, ANCHOR_X, ANCHOR_Y, t, false);
    g.drawImage(frameCanvas(s, pose, t), 0, 0);
  }
}
let gridVisible = false;
new IntersectionObserver((es) => { gridVisible = es.some((e) => e.isIntersecting); }).observe($("skin-grid"));
let previewT = 0;
let previewLast = 0;
function previewLoop(now: number): void {
  if (gridVisible && !reduceMotion.matches && now - previewLast > 1000 / 30 && mode !== "running") {
    previewLast = now;
    previewT += 2;
    drawPreviews(previewT);
  }
  requestAnimationFrame(previewLoop);
}

const tabs = [$<HTMLButtonElement>("tab-shop"), $<HTMLButtonElement>("tab-inv")];
function setTab(next: "shop" | "inv", focus = false): void {
  tab = next;
  tabs.forEach((b, i) => {
    const on = (i === 0) === (next === "shop");
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  $("skin-grid").setAttribute("aria-labelledby", next === "shop" ? "tab-shop" : "tab-inv");
  renderSkins();
}
tabs[0]!.addEventListener("click", () => setTab("shop"));
tabs[1]!.addEventListener("click", () => setTab("inv"));
for (const b of tabs) b.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setTab(tab === "shop" ? "inv" : "shop", true); }
});

/* ---------- Local rankings, profile, achievements ---------- */
function renderBest(): void { $("best").textContent = String(saved.best); $("hud-best").textContent = String(saved.best); }
function renderRanks(): void {
  const ol = $("ranks");
  ol.textContent = "";
  for (const r of saved.runs) {
    const li = document.createElement("li");
    const row = document.createElement("div");
    row.className = "r";
    const a = document.createElement("span");
    a.innerHTML = "";
    const d = document.createElement("b");
    d.className = "num";
    d.textContent = `${r.d} m`;
    a.append(d, document.createTextNode(` ${skinById(r.skin).name}${r.royal ? " (Royal)" : ""}`));
    const when = document.createElement("span");
    when.textContent = new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    row.append(a, when);
    li.append(row);
    ol.append(li);
  }
  $("ranks-empty").hidden = saved.runs.length > 0;
  ol.hidden = saved.runs.length === 0;
}
function renderStats(): void {
  const dl = $("stats");
  dl.textContent = "";
  const rows: [string, string][] = [
    ["Runs", String(saved.totalRuns)], ["Total distance", `${saved.totalM} m`], ["Best", `${saved.best} m`],
    ["Jumps", String(saved.jumps)], ["Skins tried", `${saved.skinsTried.length} of ${SKINS.length}`],
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.className = "num"; dd.textContent = v;
    dl.append(dt, dd);
  }
}
function renderAchievements(): void {
  const ul = $("achv");
  ul.textContent = "";
  for (const a of ACHIEVEMENTS) {
    const li = document.createElement("li");
    const done = !!saved.achievements[a.id];
    li.dataset.done = String(done);
    const m = document.createElement("span"); m.className = "mark"; m.setAttribute("aria-hidden", "true");
    const t = document.createElement("div");
    const b = document.createElement("b"); b.textContent = a.name;
    const s = document.createElement("span"); s.textContent = done ? `Unlocked. ${a.how}` : `Locked. ${a.how}`;
    t.append(b, s);
    li.append(m, t);
    ul.append(li);
  }
}
const nameInput = $<HTMLInputElement>("name");
nameInput.value = saved.name;
$("profile").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = nameInput.value.trim();
  const note = $("name-note");
  if (v && !/^[\p{L}\p{N} _.-]{1,20}$/u.test(v)) {
    note.dataset.tone = "error";
    note.textContent = "Use up to 20 letters, numbers, spaces, dots, dashes or underscores.";
    nameInput.setAttribute("aria-invalid", "true");
    nameInput.focus();
    return;
  }
  nameInput.removeAttribute("aria-invalid");
  saved.name = v;
  save(saved);
  note.dataset.tone = "";
  note.textContent = v ? `Saved on this device as ${v}.` : "Name cleared on this device.";
});
nameInput.setAttribute("aria-describedby", "name-note");

/* ---------- Dialogs ---------- */
let opener: HTMLElement | null = null;
function openDialog(bg: HTMLElement): void {
  opener = document.activeElement as HTMLElement | null;
  bg.hidden = false;
  const first = bg.querySelector<HTMLElement>("button, a[href]");
  first?.focus();
}
function closeDialog(bg: HTMLElement): void {
  bg.hidden = true;
  opener?.focus({ preventScroll: true });
}
for (const [bgId, xId] of [["sheet-bg", "sheet-x"], ["card-bg", "card-x"]] as const) {
  const bg = $(bgId);
  bg.addEventListener("click", (e) => { if (e.target === bg) closeDialog(bg); });
  $(xId).addEventListener("click", () => closeDialog(bg));
  bg.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeDialog(bg); return; }
    if (e.key !== "Tab") return;
    const items = [...bg.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input")].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0]!, last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

/* ---------- Score card ---------- */
const card = $<HTMLCanvasElement>("card");
let cardUrl = "";
$("share").addEventListener("click", () => {
  const d = game ? score(game) : saved.best;
  drawCard(card, { distance: d, best: saved.best, skin, world: WORLDS[game?.world ?? 0]!.name });
  $("card-note").textContent = "";
  const dl = $<HTMLAnchorElement>("card-dl");
  card.toBlob((blob) => {
    if (!blob) return;
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = URL.createObjectURL(blob);
    dl.href = cardUrl;
    const file = new File([blob], "pepe-run-score.png", { type: "image/png" });
    const shareBtn = $<HTMLButtonElement>("card-share");
    const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    shareBtn.hidden = !canShare;
    shareBtn.onclick = () => {
      navigator.share({ files: [file], text: cardText(d, skin) }).catch(() => { /* dismissed */ });
    };
  }, "image/png");
  $("card-copy").onclick = () => {
    navigator.clipboard?.writeText(cardText(d, skin)).then(
      () => { $("card-note").textContent = "Text copied."; },
      () => { $("card-note").textContent = "Copy failed. Select and copy the text manually: " + cardText(d, skin); },
    );
  };
  openDialog($("card-bg"));
});

/* ---------- Wallet ---------- */
const WALLET_KEY = "pepe-run:wallet";
let session: Session | null = null;
let balance: { v: bigint | null; err: string } = { v: null, err: "" };
const connectBtn = $<HTMLButtonElement>("connect");

function iconRow(label: string, icon: string | null, onClick: (b: HTMLButtonElement) => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "wrow";
  if (icon) {
    const img = document.createElement("img");
    img.src = icon; img.width = 28; img.height = 28; img.alt = "";
    b.append(img);
  }
  const span = document.createElement("span");
  span.textContent = label;
  b.append(span);
  b.addEventListener("click", () => onClick(b));
  return b;
}
const safeIcon = (src: string): string | null => (/^data:image\/(svg\+xml|png|webp|jpeg|gif)[;,]/i.test(src) ? src : null);

function renderSheet(): void {
  const body = $("sheet-body");
  body.textContent = "";
  const note = $("sheet-note");
  if (session) {
    $("sheet-title").textContent = "Wallet";
    const wrap = document.createElement("div");
    wrap.className = "wallet-on";
    wrap.append(...walletSummary());
    const dis = iconRow("Disconnect", null, () => {
      session = null;
      localStorage.removeItem(WALLET_KEY);
      renderWallet();
      closeDialog($("sheet-bg"));
    });
    body.append(wrap, dis);
    return;
  }
  $("sheet-title").textContent = "Connect a wallet";
  note.textContent = note.dataset.keep ? note.textContent : "";
  note.dataset.keep = "";
  const mobile = isMobileBrowser();
  if (found.length) {
    for (const d of found) {
      body.append(iconRow(d.info.name, safeIcon(d.info.icon), (b) => void doConnect(d, b)));
    }
  } else if (mobile) {
    const a = document.createElement("a");
    a.className = "wrow";
    a.href = metamaskLink(location.href);
    a.textContent = "Open in MetaMask";
    body.append(a);
    const p = document.createElement("p");
    p.className = "field-note";
    p.textContent = "Using Rabby on a phone? Open this page in the Rabby app's own browser.";
    body.append(p);
  } else {
    const p = document.createElement("p");
    p.textContent = "No browser wallet found. Install MetaMask or Rabby, then reload this page.";
    body.append(p);
  }
  const p2 = document.createElement("p");
  p2.className = "field-note";
  p2.textContent = "Connecting only reads your address, network and IMD balance. Nothing is sent or signed.";
  body.append(p2);
}

function walletSummary(): HTMLElement[] {
  if (!session) return [];
  const out: HTMLElement[] = [];
  const dl = document.createElement("dl");
  dl.className = "kv";
  const add = (k: string, v: string, cls = ""): void => {
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.textContent = v; if (cls) dd.className = cls;
    dl.append(dt, dd);
  };
  add("Wallet", session.detail.info.name);
  add("Address", short(session.address), "num");
  add("Network", chainName(session.chainId));
  out.push(dl);
  if (session.chainId !== MAINNET.id) {
    const p = document.createElement("p");
    p.textContent = "IMD is on Ethereum Mainnet. Switch network to read your balance.";
    const b = iconRow(`Switch to ${MAINNET.name}`, null, (btn) => void doSwitch(btn));
    out.push(p, b);
  } else {
    const p = document.createElement("p");
    if (balance.err) { p.className = "field-note"; p.dataset.tone = "error"; p.textContent = balance.err; }
    else if (balance.v === null) p.textContent = "Reading IMD balance…";
    else { p.className = "bal num"; p.textContent = `${formatUnits(balance.v)} IMD`; }
    out.push(p);
  }
  return out;
}

function renderWallet(): void {
  connectBtn.textContent = session ? (session.chainId === MAINNET.id ? short(session.address) : `Switch to ${MAINNET.name}`) : "Connect";
  const box = $("wallet-box");
  box.textContent = "";
  if (!session) {
    const p = document.createElement("p");
    p.textContent = "Connect a wallet to read its IMD balance. Reading a balance asks for nothing to sign.";
    box.append(p);
  } else box.append(...walletSummary());
  if (!$("sheet-bg").hidden) renderSheet();
}

async function refreshBalance(): Promise<void> {
  if (!session || session.chainId !== MAINNET.id) return;
  balance = { v: null, err: "" };
  renderWallet();
  const s = session;
  try {
    const v = await imdBalance(s.detail.provider, s.address);
    if (session === s) balance = { v, err: "" };
  } catch (e) {
    if (session === s) balance = { v: null, err: `Could not read the balance: ${(e as Error).message || "the wallet refused the call"}. Try again later.` };
  }
  renderWallet();
}

const bound = new WeakSet<Detail>();
function bind(d: Detail): void {
  if (bound.has(d) || !d.provider.on) return;
  bound.add(d);
  d.provider.on("accountsChanged", (a: unknown) => {
    if (session?.detail !== d) return;
    const list = a as string[];
    if (!list?.[0]) { session = null; localStorage.removeItem(WALLET_KEY); renderWallet(); return; }
    session = { ...session, address: list[0] };
    void refreshBalance();
    renderWallet();
  });
  d.provider.on("chainChanged", (c: unknown) => {
    if (session?.detail !== d) return;
    session = { ...session, chainId: Number.parseInt(String(c), 16) };
    balance = { v: null, err: "" };
    renderWallet();
    void refreshBalance();
  });
}

async function doConnect(d: Detail, btn: HTMLButtonElement): Promise<void> {
  const rows = [...$("sheet-body").querySelectorAll<HTMLButtonElement>("button.wrow")];
  rows.forEach((r) => { r.disabled = true; });
  const label = btn.querySelector("span")!;
  label.textContent = `${d.info.name} · opening…`;
  try {
    session = await connect(d);
    bind(d);
    localStorage.setItem(WALLET_KEY, d.info.rdns);
    renderWallet();
    closeDialog($("sheet-bg"));
    void refreshBalance();
  } catch (e) {
    const err = e as { code?: number; message?: string };
    const note = $("sheet-note");
    note.textContent = err.code === 4001 ? "Request declined in the wallet. Choose a wallet to try again." : `Could not connect: ${err.message ?? "unknown error"}.`;
    note.dataset.keep = "1";
    renderSheet();
  }
}

async function doSwitch(btn: HTMLButtonElement): Promise<void> {
  if (!session) return;
  btn.disabled = true;
  try {
    await switchToMainnet(session.detail.provider);
  } catch (e) {
    const err = e as { code?: number; message?: string };
    const note = $("sheet-note");
    note.textContent = err.code === 4001 ? "Network switch declined." : `Could not switch: ${err.message ?? "unknown error"}.`;
  }
  btn.disabled = false;
}

connectBtn.addEventListener("click", () => {
  renderSheet();
  openDialog($("sheet-bg"));
});

onFound(() => {
  if (!$("sheet-bg").hidden && !session) renderSheet();
  const want = localStorage.getItem(WALLET_KEY);
  const d = found.find((f) => f.info.rdns === want);
  if (want && d && !session) {
    restore(d).then((s) => {
      if (s && !session) { session = s; bind(d); renderWallet(); void refreshBalance(); }
    }).catch(() => { /* wallet locked: stay disconnected */ });
  }
});
discover();
void ETHERSCAN_TOKEN;

/* ---------- Boot ---------- */
$("skin-name").textContent = skin.name;
renderSkins();
renderBest();
renderRanks();
renderStats();
renderAchievements();
renderWallet();
updateHud();
requestAnimationFrame(frame);
requestAnimationFrame(previewLoop);
