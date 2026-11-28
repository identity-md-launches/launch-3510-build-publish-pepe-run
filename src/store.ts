/** Everything kept on this device: best, practice runs, achievements, profile, settings. */

export interface Run { d: number; skin: string; at: number; royal: boolean }
export interface Saved {
  v: 1;
  best: number;
  runs: Run[];
  achievements: Record<string, number>;
  name: string;
  skin: string;
  muted: boolean;
  totalRuns: number;
  totalM: number;
  jumps: number;
  ducks: number;
  skinsTried: string[];
}

const KEY = "pepe-run:v1";

const fresh = (): Saved => ({
  v: 1, best: 0, runs: [], achievements: {}, name: "", skin: "classic", muted: false,
  totalRuns: 0, totalM: 0, jumps: 0, ducks: 0, skinsTried: ["classic"],
});

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const v = JSON.parse(raw) as Partial<Saved>;
    return { ...fresh(), ...v, v: 1 };
  } catch {
    return fresh();
  }
}

export function save(s: Saved): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
}

export interface Achievement { id: string; name: string; how: string; test: (s: Saved, last: Run | null, livesUsed: number) => boolean }

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "first", name: "First steps", how: "Finish one run.", test: (s) => s.totalRuns >= 1 },
  { id: "m100", name: "Warmed up", how: "Run 100 m in one go.", test: (_s, r) => (r?.d ?? 0) >= 100 },
  { id: "city", name: "City lights", how: "Reach Neon Rooftops at 400 m.", test: (_s, r) => (r?.d ?? 0) >= 400 },
  { id: "vault", name: "Stargazer", how: "Reach the Ruined Observatory at 1000 m.", test: (_s, r) => (r?.d ?? 0) >= 1000 },
  { id: "m2000", name: "Marathon frog", how: "Run 2000 m in one go.", test: (_s, r) => (r?.d ?? 0) >= 2000 },
  { id: "runs25", name: "Regular", how: "Finish 25 runs.", test: (s) => s.totalRuns >= 25 },
  { id: "jumps100", name: "Spring legs", how: "Jump 100 times in total.", test: (s) => s.jumps >= 100 },
  { id: "skins5", name: "Wardrobe", how: "Run with 5 different skins.", test: (s) => s.skinsTried.length >= 5 },
  { id: "royal", name: "Second chance", how: "Use the Royal extra life.", test: (_s, _r, used) => used > 0 },
];

/** Records a finished run; returns ids of achievements unlocked by it. */
export function recordRun(s: Saved, run: Run, jumps: number, ducks: number, livesUsed: number): string[] {
  s.totalRuns++;
  s.totalM += run.d;
  s.jumps += jumps;
  s.ducks += ducks;
  if (!s.skinsTried.includes(run.skin)) s.skinsTried.push(run.skin);
  s.runs.push(run);
  s.runs.sort((a, b) => b.d - a.d || a.at - b.at);
  s.runs = s.runs.slice(0, 10);
  if (run.d > s.best) s.best = run.d;
  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements[a.id] && a.test(s, run, livesUsed)) {
      s.achievements[a.id] = run.at;
      unlocked.push(a.id);
    }
  }
  save(s);
  return unlocked;
}
