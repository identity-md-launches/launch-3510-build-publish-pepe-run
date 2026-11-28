/**
 * Sound cues. Engine events map to named cues; each cue is a short WebAudio synth blip, so the
 * site ships no audio files. The upstream cues.json could not be fetched (see README), so the cue
 * names below are this site's own.
 */
                                             

                                                                                         

export const EVENT_CUES                         = {
  jump: "jump", duck: "duck", land: "land", hit: "hit", life: "life", world: "world",
};

                                                                                    
const TONES                      = {
  jump: [{ f: 420, to: 820, d: 0.12, type: "square", v: 0.08 }],
  duck: [{ f: 260, to: 160, d: 0.08, type: "square", v: 0.06 }],
  land: [{ f: 140, to: 90, d: 0.05, type: "triangle", v: 0.08 }],
  hit: [{ f: 300, to: 60, d: 0.35, type: "sawtooth", v: 0.1 }],
  life: [{ f: 520, to: 1040, d: 0.2, type: "square", v: 0.08 }, { f: 780, to: 1560, d: 0.2, type: "square", v: 0.05 }],
  world: [{ f: 660, to: 990, d: 0.18, type: "triangle", v: 0.09 }],
  best: [{ f: 880, to: 1320, d: 0.25, type: "triangle", v: 0.09 }],
  start: [{ f: 330, to: 660, d: 0.15, type: "triangle", v: 0.08 }],
};

let ctx                      = null;
let muted = false;

export const setMuted = (m         )       => { muted = m; };
export const isMuted = ()          => muted;

/** Must be called from a user gesture before the first cue can sound. */
export function unlockAudio()       {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function play(cue     )       {
  if (muted || !ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  for (const t of TONES[cue]) {
    const o = ctx.createOscillator();
    const gain = ctx.createGain();
    o.type = t.type;
    o.frequency.setValueAtTime(t.f, now);
    o.frequency.exponentialRampToValueAtTime(t.to, now + t.d);
    gain.gain.setValueAtTime(t.v, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t.d);
    o.connect(gain).connect(ctx.destination);
    o.start(now);
    o.stop(now + t.d + 0.02);
  }
}
