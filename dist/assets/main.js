import {
  BASE_SPEED_MM_S, BUTTON_DUCK, BUTTON_JUMP, MM_PER_PX, SUBPX, TICK_RATE,
  createRun, playerHitbox, scoreOf, stepRun,               
} from "./engine.mjs";
import { loadMedia,            } from "./media.js";
import { SKINS, column, drawCharacter, initSkins, skinById,                      } from "./skins.js";
import { FRONT_X, GROUND_Y, VIEW_H, VIEW_W, drawObstacle, drawPlayerBox, drawWorld, worldAt, worldName } from "./world.js";
import { play, setCues, setMuted, setMusic, unlockAudio } from "./audio.js";
import { ACHIEVEMENTS, load, recordRun, save } from "./store.js";
import { cardText, drawCard,                } from "./share.js";
import {
  ETHERSCAN_TOKEN, MAINNET, chainName, connect, discover, formatUnits, found, imdBalance,
  isMobileBrowser, metamaskLink, onFound, restore, short, switchToMainnet,                           
} from "./wallet.js";

const $ =                                      (id        )    => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el     ;
};

/* ---------- Pinned media ---------- */
let media       ;
try {
  media = await loadMedia();
} catch (e) {
  $("start").setAttribute("disabled", "");
  $("hint").textContent = "The game art could not load. Reload the page to try again.";
  throw e;
}
initSkins(media.chars);
setCues(media.cues);
const bg = media.bg;

const saved = load();
setMuted(saved.muted);
let skin       = skinById(saved.skin);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Canvas ---------- */
const canvas = $                   ("screen");
const ctx = canvas.getContext("2d", { alpha: false }) ;
let scale = 1;
function resize()       {
  const cssW = canvas.clientWidth || VIEW_W;
  scale = Math.max(1, Math.round((cssW * (window.devicePixelRatio || 1)) / VIEW_W));
  canvas.width = VIEW_W * scale;
  canvas.height = VIEW_H * scale;
  ctx.imageSmoothingEnabled = false;
}
new ResizeObserver(resize).observe(canvas);
resize();

/* ---------- Game state: game/engine.mjs, one stepRun per 1/60 s tick ---------- */
const TICK_S = 1 / TICK_RATE;
const stage = $("game");
                                        
let mode       = "idle";
let state                  = null;
let prev                  = null;
/** Skin and Royal flag are fixed when a run starts; gallery changes apply to the next run. */
let runSkin       = skin;
let worldIdx = 0;
let nextMilestone = 100;
let ducks = 0;
let result                   = null;
/** Held inputs by source; the engine receives the held mask every tick. */
const jumpSrc = new Set        ();
const duckSrc = new Set        ();
/** A press that began and ended between two ticks still reaches the engine for one tick. */
let jumpLatch = false;
let overAt = 0;
let lastFrame = 0;
let acc = 0;
let idleMm = 0;
let animMs = 0;
let hudCounter = 0;
const frameTimes           = [];

const test = { get mode() { return mode; }, get state() { return state; }, get result() { return result; }, frameTimes };
(window                                         ).__pepeRun = test;

const modalBg = ()                     => (["sheet-bg", "card-bg"]         ).map((id) => $(id)).find((el) => !el.hidden) ?? null;

function randomSeed()         {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] ;
}

function startRun()       {
  unlockAudio();
  play("menu");
  runSkin = skin;
  state = createRun(randomSeed(), runSkin.tier === "royal");
  prev = state;
  worldIdx = 0;
  nextMilestone = 100;
  ducks = 0;
  result = null;
  jumpSrc.clear();
  duckSrc.clear();
  jumpLatch = false;
  animMs = 0;
  mode = "running";
  stage.dataset.mode = mode;
  acc = 0;
  setMusic(true);
  $("start-panel").hidden = true;
  $("over-panel").hidden = true;
  if (!modalBg()) $("game").focus({ preventScroll: true });
  announce(`Run started as ${runSkin.name}.`);
}

function tick()       {
  const s = state ;
  const buttons = (jumpSrc.size > 0 || jumpLatch ? BUTTON_JUMP : 0) | (duckSrc.size > 0 ? BUTTON_DUCK : 0);
  jumpLatch = false;
  const n = stepRun(s, buttons);
  if (n.jumps > s.jumps) play("jump");
  if (s.airborne && !n.airborne) play("landing");
  if (n.ducking && !s.ducking) { play("duck"); ducks++; }
  if (n.savedAtTick !== s.savedAtTick) { play("revive"); toast("Royal life used"); }
  const m = Math.floor(n.distanceMm / 1000);
  const w = worldAt(bg, m);
  if (w !== worldIdx) { worldIdx = w; toast(worldName(bg, w)); play("milestone"); }
  else if (m >= nextMilestone) play("milestone");
  while (m >= nextMilestone) nextMilestone += 100;
  if (!n.alive) play("death");
  // Run frames are 90 ms at base speed, faster with speed, never under 45 ms.
  animMs += (1000 / TICK_RATE) * Math.min(2, n.speedMmPerSec / BASE_SPEED_MM_S);
  prev = s;
  state = n;
}

function endRun(s          )       {
  mode = "over";
  stage.dataset.mode = mode;
  setMusic(false);
  jumpSrc.clear();
  duckSrc.clear();
  overAt = performance.now();
  const d = scoreOf(s).distanceM;
  const prevBest = saved.best;
  const royalUsed = s.savedAtTick >= 0;
  const unlocked = recordRun(saved, { d, skin: runSkin.id, at: Date.now(), royal: s.royal }, s.jumps, ducks, royalUsed ? 1 : 0);
  const isBest = d > prevBest;
  result = { d, skin: runSkin, world: worldName(bg, worldIdx), best: saved.best, name: saved.name, royal: s.royal };
  $("final").textContent = String(d);
  $("best-note").textContent = isBest ? "New personal best" : `Personal best: ${saved.best} m`;
  $("over-panel").hidden = false;
  // Never pull focus out of an open dialog; closing it returns focus to its opener.
  if (!modalBg()) $                   ("again").focus({ preventScroll: true });
  const names = unlocked.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name).filter(Boolean);
  announce(`Run over. ${d} metres. ${isBest ? "New personal best." : `Personal best ${saved.best} metres.`}`
    + (names.length ? ` Achievement${names.length > 1 ? "s" : ""} unlocked: ${names.join(", ")}.` : ""));
  renderBest();
  renderRanks();
  renderAchievements(unlocked);
  renderStats();
}

const announce = (t        )       => { $("announce").textContent = t; };

/* ---------- Loop ---------- */
function frame(now        )       {
  if (lastFrame) {
    const dt = now - lastFrame;
    frameTimes.push(dt);
    if (frameTimes.length > 1200) frameTimes.shift();
    if (mode === "running" && state) {
      acc += Math.min(dt / 1000, 0.25);
      while (acc >= TICK_S && state.alive) {
        tick();
        acc -= TICK_S;
      }
      if (!state.alive) endRun(state);
    } else if (!reduceMotion.matches) {
      idleMm += (dt / 1000) * BASE_SPEED_MM_S * 0.5;
      animMs += dt * 0.5;
    }
  }
  lastFrame = now;
  render(mode === "running" ? acc / TICK_S : 1);
  if (++hudCounter % 6 === 0 || mode !== "running") updateHud();
  requestAnimationFrame(frame);
}

const lerp = (a        , b        , t        )         => a + (b - a) * t;

function render(alpha        )       {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const s = state;
  const p = prev ?? s;
  const dMm = s && p ? lerp(p.distanceMm, s.distanceMm, alpha) : idleMm;
  const wi = s ? worldAt(bg, Math.floor(s.distanceMm / 1000)) : 0;
  drawWorld(ctx, media, wi, dMm / MM_PER_PX);
  const now = performance.now();
  let lift = 0;
  let anim       = "run";
  let ducking = false;
  const who = s ? runSkin : skin;
  if (s && p) {
    for (const o of s.obstacles) drawObstacle(ctx, media, o, (o.worldMm - dMm) / MM_PER_PX, now);
    lift = Math.max(0, lerp(p.yQ8, s.yQ8, alpha) / SUBPX);
    ducking = s.ducking;
    anim = s.airborne ? (s.vyQ8 > 0 ? "jumpRise" : "jumpFall") : ducking ? "duck" : "run";
    if (!s.alive) anim = "jumpFall";
  }
  const box = playerHitbox(0, ducking);
  drawPlayerBox(ctx, box.widthPx, box.heightPx, lift);
  const saving = s && s.savedAtTick >= 0 && s.tick - s.savedAtTick < 60;
  const dead = s && !s.alive;
  if ((saving || dead) && Math.floor(now / 100) % 2 === 0) ctx.globalAlpha = 0.45;
  const col = reduceMotion.matches && !s ? 0 : column(media.chars, anim, animMs);
  // Foot anchor (32, 60) on the centre of the engine's 32 px box, standing on the ground line.
  drawCharacter(ctx, media, who, col, FRONT_X - box.widthPx / 2, GROUND_Y - lift);
  ctx.globalAlpha = 1;
}

let toastTimer = 0;
function toast(text        )       {
  const el = $("world-toast");
  el.textContent = text;
  el.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 1600);
}

function updateHud()       {
  const s = state;
  $("hud-dist").textContent = String(s ? scoreOf(s).distanceM : 0);
  $("hud-speed").textContent = ((s?.speedMmPerSec ?? BASE_SPEED_MM_S) / 1000).toFixed(1);
  $("hud-best").textContent = String(saved.best);
}

/* ---------- Input ---------- */
const JUMP_KEYS = new Set(["Space", "ArrowUp", "KeyW"]);
const DUCK_KEYS = new Set(["ArrowDown", "KeyS"]);
const isControl = (t                    )          =>
  t instanceof HTMLElement && !!t.closest("button, a, input, textarea, select, summary, [role='tab']");
const padJump = $                   ("pad-jump");
const padDuck = $                   ("pad-duck");
const isPad = (t                    )          => t === padJump || t === padDuck;

function pressJump(src        )       {
  if (mode === "running") { jumpSrc.add(src); jumpLatch = true; }
}
const canRetry = ()          => mode === "idle" || (mode === "over" && performance.now() - overAt > 500);

window.addEventListener("keydown", (e) => {
  const open = modalBg();
  if (open) {
    if (e.key === "Escape") { e.preventDefault(); closeDialog(open); }
    return;
  }
  if (isPad(e.target)) return; // the pads handle their own keys
  if (mode === "running") {
    if (JUMP_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) pressJump("key"); }
    else if (DUCK_KEYS.has(e.code)) { e.preventDefault(); duckSrc.add("key"); }
    return;
  }
  if (JUMP_KEYS.has(e.code) && !e.repeat && !isControl(e.target)) {
    if (!canRetry()) return;
    e.preventDefault();
    startRun();
  }
});
window.addEventListener("keyup", (e) => {
  if (JUMP_KEYS.has(e.code)) jumpSrc.delete("key");
  if (DUCK_KEYS.has(e.code)) duckSrc.delete("key");
});
window.addEventListener("blur", () => { jumpSrc.clear(); duckSrc.clear(); padDuck.dataset.held = "false"; });

stage.addEventListener("pointerdown", (e) => {
  if (isControl(e.target)) return;
  e.preventDefault();
  if (mode === "running") {
    pressJump("stage");
    try { stage.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  } else if (mode === "idle") startRun();
});
const stageUp = ()       => { jumpSrc.delete("stage"); };
stage.addEventListener("pointerup", stageUp);
stage.addEventListener("pointercancel", stageUp);
stage.addEventListener("lostpointercapture", stageUp);
stage.addEventListener("contextmenu", (e) => e.preventDefault());

// Jump pad: a press jumps (held for a higher jump); between runs it starts or retries.
padJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (mode === "running") {
    pressJump("pad");
    try { padJump.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  } else if (canRetry()) startRun();
});
const padJumpUp = ()       => { jumpSrc.delete("pad"); };
padJump.addEventListener("pointerup", padJumpUp);
padJump.addEventListener("pointercancel", padJumpUp);
padJump.addEventListener("lostpointercapture", padJumpUp);
const PAD_KEYS = new Set(["Enter", " "]);
padJump.addEventListener("keydown", (e) => {
  if (!PAD_KEYS.has(e.key) && !JUMP_KEYS.has(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (mode === "running") pressJump("padkey");
  else if (canRetry()) startRun();
});
padJump.addEventListener("keyup", (e) => { if (PAD_KEYS.has(e.key) || JUMP_KEYS.has(e.code)) { e.preventDefault(); jumpSrc.delete("padkey"); } });

// Duck pad: held from press to release, by pointer or by Enter/Space while focused.
const duckOn = (src        )       => { duckSrc.add(src); padDuck.dataset.held = "true"; };
const duckOff = (src        )       => {
  duckSrc.delete(src);
  if (!duckSrc.has("pad") && !duckSrc.has("padkey")) padDuck.dataset.held = "false";
};
padDuck.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  duckOn("pad");
  try { padDuck.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
});
padDuck.addEventListener("pointerup", () => duckOff("pad"));
padDuck.addEventListener("pointercancel", () => duckOff("pad"));
padDuck.addEventListener("lostpointercapture", () => duckOff("pad"));
padDuck.addEventListener("keydown", (e) => {
  if (!PAD_KEYS.has(e.key) && !DUCK_KEYS.has(e.code)) return;
  e.preventDefault();
  duckOn("padkey");
});
padDuck.addEventListener("keyup", (e) => { if (PAD_KEYS.has(e.key) || DUCK_KEYS.has(e.code)) { e.preventDefault(); duckOff("padkey"); } });
padDuck.addEventListener("blur", () => duckOff("padkey"));
padJump.addEventListener("blur", () => { jumpSrc.delete("padkey"); });
for (const b of [padJump, padDuck]) b.addEventListener("contextmenu", (e) => e.preventDefault());

$("start").addEventListener("click", startRun);
$("again").addEventListener("click", () => { if (performance.now() - overAt > 400) startRun(); });
if (matchMedia("(pointer: coarse)").matches) {
  $("hint").hidden = true;
  $("hint-touch").hidden = false;
}

const soundBtn = $("sound");
const syncSound = ()       => {
  soundBtn.setAttribute("aria-pressed", String(!saved.muted));
  soundBtn.setAttribute("aria-label", saved.muted ? "Sound and music off" : "Sound and music on");
};
soundBtn.addEventListener("click", () => {
  saved.muted = !saved.muted;
  if (!saved.muted) unlockAudio();
  setMuted(saved.muted);
  save(saved);
  syncSound();
});
syncSound();

/* ---------- Skins ---------- */
let tab                 = "shop";
const previews                                      = [];
function renderSkins()       {
  const grid = $("skin-grid");
  grid.textContent = "";
  previews.length = 0;
  $("tab-note").textContent = tab === "shop"
    ? "Purchases are unavailable until a game contract is deployed."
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
    if (tab === "shop") price.textContent = s.tier === "free" ? "Free" : s.tier === "royal" ? "Royal · Practice only" : "Premium · Practice only";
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
function selectSkin(s      )       {
  skin = s;
  saved.skin = s.id;
  save(saved);
  $("skin-name").textContent = s.name;
  renderSkins();
  announce(mode === "running" ? `${s.name} selected. It applies from your next run.` : `${s.name} selected for practice.`);
  if (mode !== "running") {
    $("game").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
  }
}
function drawPreviews(t        )       {
  const col = reduceMotion.matches ? 0 : column(media.chars, "run", t);
  for (const { c, s } of previews) {
    const g = c.getContext("2d") ;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = "#0b0e12";
    g.fillRect(0, 60, 64, 4);
    drawCharacter(g, media, s, col, media.chars.anchor.x, media.chars.anchor.y);
  }
}
let gridVisible = false;
new IntersectionObserver((es) => { gridVisible = es.some((e) => e.isIntersecting); }).observe($("skin-grid"));
let previewT = 0;
let previewLast = 0;
function previewLoop(now        )       {
  if (gridVisible && !reduceMotion.matches && now - previewLast > 1000 / 30 && mode !== "running") {
    previewLast = now;
    previewT += 1000 / 30;
    drawPreviews(previewT);
  }
  requestAnimationFrame(previewLoop);
}

const tabs = [$                   ("tab-shop"), $                   ("tab-inv")];
function setTab(next                , focus = false)       {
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
tabs[0] .addEventListener("click", () => setTab("shop"));
tabs[1] .addEventListener("click", () => setTab("inv"));
for (const b of tabs) b.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setTab(tab === "shop" ? "inv" : "shop", true); }
});

/* ---------- Local rankings, profile, achievements ---------- */
function renderBest()       { $("best").textContent = String(saved.best); $("hud-best").textContent = String(saved.best); }
function renderRanks()       {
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
    a.append(d, document.createTextNode(` ${skinById(r.skin).name}${r.royal ? ", Royal extra life" : ""}`));
    const when = document.createElement("span");
    when.textContent = new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    row.append(a, when);
    li.append(row);
    ol.append(li);
  }
  $("ranks-empty").hidden = saved.runs.length > 0;
  ol.hidden = saved.runs.length === 0;
}
function renderStats()       {
  const dl = $("stats");
  dl.textContent = "";
  const rows                     = [
    ["Runs", String(saved.totalRuns)], ["Total distance", `${saved.totalM} m`], ["Best", `${saved.best} m`],
    ["Jumps", String(saved.jumps)], ["Skins tried", `${saved.skinsTried.length} of ${SKINS.length}`],
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.className = "num"; dd.textContent = v;
    dl.append(dt, dd);
  }
}
function renderAchievements(fresh                    = [])       {
  const ul = $("achv");
  ul.textContent = "";
  for (const a of ACHIEVEMENTS) {
    const li = document.createElement("li");
    const done = !!saved.achievements[a.id];
    li.dataset.done = String(done);
    if (fresh.includes(a.id)) li.dataset.new = "true";
    const m = document.createElement("span"); m.className = "mark"; m.setAttribute("aria-hidden", "true");
    const t = document.createElement("div");
    const b = document.createElement("b"); b.textContent = a.name;
    const s = document.createElement("span"); s.textContent = `${fresh.includes(a.id) ? "New. " : done ? "Unlocked. " : "Locked. "}${a.how}`;
    t.append(b, s);
    li.append(m, t);
    ul.append(li);
  }
}
const nameInput = $                  ("name");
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
let opener                     = null;
function openDialog(bg             )       {
  opener = document.activeElement                      ;
  bg.hidden = false;
  const first = bg.querySelector             ("button, a[href]");
  first?.focus();
}
function closeDialog(bg             )       {
  bg.hidden = true;
  opener?.focus({ preventScroll: true });
}
for (const [bgId, xId] of [["sheet-bg", "sheet-x"], ["card-bg", "card-x"]]         ) {
  const bg = $(bgId);
  bg.addEventListener("click", (e) => { if (e.target === bg) closeDialog(bg); });
  $(xId).addEventListener("click", () => closeDialog(bg));
  bg.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeDialog(bg); return; }
    if (e.key !== "Tab") return;
    const items = [...bg.querySelectorAll             ("button:not(:disabled), a[href], input")].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0] , last = items[items.length - 1] ;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

/* ---------- Score card ---------- */
const card = $                   ("card");
let cardUrl = "";
$("share").addEventListener("click", () => {
  const r = result;
  if (!r) return;
  drawCard(card, media, r);
  const text = cardText(r);
  $("card-note").textContent = "";
  const dl = $                   ("card-dl");
  card.toBlob((blob) => {
    if (!blob) return;
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = URL.createObjectURL(blob);
    dl.href = cardUrl;
    const file = new File([blob], "pepe-run-score.png", { type: "image/png" });
    const shareBtn = $                   ("card-share");
    const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    shareBtn.hidden = !canShare;
    shareBtn.onclick = () => {
      navigator.share({ files: [file], text }).catch(() => { /* dismissed */ });
    };
  }, "image/png");
  $("card-copy").onclick = () => {
    navigator.clipboard?.writeText(text).then(
      () => { $("card-note").textContent = "Text copied."; },
      () => { $("card-note").textContent = "Copy failed. Select and copy the text manually: " + text; },
    );
  };
  openDialog($("card-bg"));
});

/* ---------- Wallet ---------- */
const WALLET_KEY = "pepe-run:wallet";
let session                 = null;
let balance                                    = { v: null, err: "" };
const connectBtn = $                   ("connect");

function iconRow(label        , icon               , onClick                                )                    {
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
const safeIcon = (src        )                => (/^data:image\/(svg\+xml|png|webp|jpeg|gif)[;,]/i.test(src) ? src : null);

function renderSheet()       {
  const body = $("sheet-body");
  body.textContent = "";
  const note = $("sheet-note");
  if (session) {
    $("sheet-title").textContent = "Wallet";
    const wrap = document.createElement("div");
    wrap.className = "wallet-on";
    wrap.append(...walletSummary("sheet"));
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

/** Result of the last network switch, shown beside the button that asked for it. */
let switchNote                                                  = null;

function walletSummary(where                 )                {
  if (!session) return [];
  const out                = [];
  const dl = document.createElement("dl");
  dl.className = "kv";
  const add = (k        , v        , cls = "")       => {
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
    const b = iconRow(`Switch to ${MAINNET.name}`, null, () => void doSwitch(where));
    b.dataset.switch = where;
    const status = document.createElement("p");
    status.className = "field-note";
    status.setAttribute("role", "status");
    if (switchNote?.where === where) { status.dataset.tone = "error"; status.textContent = switchNote.text; }
    out.push(p, b, status);
  } else {
    const p = document.createElement("p");
    if (balance.err) { p.className = "field-note"; p.dataset.tone = "error"; p.textContent = balance.err; }
    else if (balance.v === null) p.textContent = "Reading IMD balance…";
    else { p.className = "bal num"; p.textContent = `${formatUnits(balance.v)} IMD`; }
    out.push(p);
  }
  return out;
}

function renderWallet()       {
  connectBtn.textContent = session ? (session.chainId === MAINNET.id ? short(session.address) : `Switch to ${MAINNET.name}`) : "Connect";
  const box = $("wallet-box");
  box.textContent = "";
  if (!session) {
    const p = document.createElement("p");
    p.textContent = "Connect a wallet to read its IMD balance. Reading a balance asks for nothing to sign.";
    box.append(p);
  } else box.append(...walletSummary("box"));
  if (!$("sheet-bg").hidden) renderSheet();
}

async function refreshBalance()                {
  if (!session || session.chainId !== MAINNET.id) return;
  balance = { v: null, err: "" };
  renderWallet();
  const s = session;
  try {
    const v = await imdBalance(s.detail.provider, s.address);
    if (session === s) balance = { v, err: "" };
  } catch (e) {
    if (session === s) balance = { v: null, err: `Could not read the balance: ${(e         ).message || "the wallet refused the call"}. Try again later.` };
  }
  renderWallet();
}

const bound = new WeakSet        ();
function bind(d        )       {
  if (bound.has(d) || !d.provider.on) return;
  bound.add(d);
  d.provider.on("accountsChanged", (a         ) => {
    if (session?.detail !== d) return;
    const list = a            ;
    if (!list?.[0]) { session = null; localStorage.removeItem(WALLET_KEY); renderWallet(); return; }
    session = { ...session, address: list[0] };
    void refreshBalance();
    renderWallet();
  });
  d.provider.on("chainChanged", (c         ) => {
    if (session?.detail !== d) return;
    session = { ...session, chainId: Number.parseInt(String(c), 16) };
    switchNote = null;
    balance = { v: null, err: "" };
    renderWallet();
    void refreshBalance();
  });
}

async function doConnect(d        , btn                   )                {
  const rows = [...$("sheet-body").querySelectorAll                   ("button.wrow")];
  rows.forEach((r) => { r.disabled = true; });
  const label = btn.querySelector("span") ;
  label.textContent = `${d.info.name} · opening…`;
  try {
    session = await connect(d);
    bind(d);
    localStorage.setItem(WALLET_KEY, d.info.rdns);
    renderWallet();
    closeDialog($("sheet-bg"));
    void refreshBalance();
  } catch (e) {
    const err = e                                       ;
    const note = $("sheet-note");
    note.textContent = err.code === 4001 ? "Request declined in the wallet. Choose a wallet to try again." : `Could not connect: ${err.message ?? "unknown error"}.`;
    note.dataset.keep = "1";
    renderSheet();
  }
}

async function doSwitch(where                 )                {
  if (!session) return;
  const container = where === "sheet" ? $("sheet-body") : $("wallet-box");
  const btn = container.querySelector                   (`[data-switch="${where}"]`);
  if (btn) btn.disabled = true;
  switchNote = null;
  try {
    await switchToMainnet(session.detail.provider);
  } catch (e) {
    const err = e                                       ;
    switchNote = {
      where,
      text: err.code === 4001 ? "Network switch declined. Try again when you're ready." : `Could not switch: ${err.message ?? "unknown error"}. Try again.`,
    };
  }
  renderWallet();
  // The rows were re-rendered: keep focus on the switch button the visitor used, if it is still offered.
  container.querySelector                   (`[data-switch="${where}"]`)?.focus();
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
