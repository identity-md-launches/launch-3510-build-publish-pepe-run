/**
 * Sound from the pinned packs: media/sfx/cues.wav is one sprite sliced by the names in
 * media/sfx/cues.json, and media/music/run.ogg is the looping soundtrack. Nothing is fetched
 * until the first user gesture that unlocks audio while sound is on.
 */
import { MEDIA_URL, type Cues } from "./media.ts";

/** The cue names in cues.json. */
export type Cue = "menu" | "jump" | "duck" | "landing" | "milestone" | "revive" | "death";

let ctx: AudioContext | null = null;
let sprite: AudioBuffer | null = null;
let loading = false;
let cues: Cues = {};
let muted = false;
let music: HTMLAudioElement | null = null;
let musicWanted = false;

export const setCues = (c: Cues): void => { cues = c; };
export const isMuted = (): boolean => muted;

export function setMuted(m: boolean): void {
  muted = m;
  if (m) music?.pause();
  else if (musicWanted) startMusic();
}

/** Call from a user gesture. Creates the context and loads the cue sprite once. */
export function unlockAudio(): void {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
    return;
  }
  if (sprite || loading) return;
  loading = true;
  fetch(MEDIA_URL.cuesWav)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((buf) => ctx!.decodeAudioData(buf))
    .then((b) => { sprite = b; })
    .catch(() => { loading = false; /* stays silent; a later gesture retries */ });
}

export function play(cue: Cue): void {
  if (muted || !ctx || !sprite || ctx.state !== "running") return;
  const slice = cues[cue];
  if (!slice) return;
  const [start, end] = slice;
  const src = ctx.createBufferSource();
  src.buffer = sprite;
  const gain = ctx.createGain();
  gain.gain.value = 0.7;
  src.connect(gain).connect(ctx.destination);
  src.start(0, start / 1000, Math.max(0, end - start) / 1000);
}

function startMusic(): void {
  if (muted) return;
  if (!music) {
    music = new Audio(MEDIA_URL.music);
    music.loop = true;
    music.volume = 0.35;
    music.preload = "auto";
  }
  music.play().catch(() => { /* blocked or the browser cannot decode Ogg Vorbis: play on without music */ });
}

/** Music runs during a run and stops between runs. */
export function setMusic(on: boolean): void {
  musicWanted = on;
  if (on) startMusic();
  else music?.pause();
}
