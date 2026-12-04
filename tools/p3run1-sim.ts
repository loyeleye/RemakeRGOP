// Part 3 run 1 (the gathering): a headless check of the placeholder numbers in src/engine/p3run1.ts.
// Bots report; they don't tune. Run: npx tsx tools/p3run1-sim.ts
import { P3R1, P3R1_WISPS, command, newState, step, beamTiles, face8, glowR, ringR, wall, type P, type P3R1State } from "../src/engine/p3run1.js";

const clone = (s: P3R1State) => structuredClone(s);
/** One tick; everything that happened is kept on the state's log too, so a walk doesn't hide an event. */
const LOG = new WeakMap<P3R1State, string[]>();
function tick(s: P3R1State) {
  step(s);
  const l = LOG.get(s) ?? [];
  l.push(...s.events.map((e) => `${s.tick} ${e}`));
  LOG.set(s, l);
}
const logged = (s: P3R1State, what: string, since: number) => (LOG.get(s) ?? []).find((e) => +e.split(" ")[0]! > since && e.split(" ")[1]!.startsWith(what));
const tickOf = (e: string | undefined) => (e ? +e.split(" ")[0]! : -1);
const R = P3R1;
const at = (s: P3R1State, p: P) => s.rook.x === p.x && s.rook.y === p.y;

/** Walk to a tile; step until there, lost, or a cap. True if he got there alive. */
function walkTo(s: P3R1State, to: P, cap = 80) {
  command(s, { t: "walk", to });
  for (let i = 0; i < cap && !at(s, to); i++) {
    tick(s);
    if (s.lost) return false;
  }
  return at(s, to);
}
/** Does going to `to` right now succeed, if he set off `delay` ticks late. */
function goesSafely(s: P3R1State, to: P, delay: number) {
  const c = clone(s);
  for (let i = 0; i < delay; i++) {
    tick(c);
    if (c.lost) return false;
  }
  return walkTo(c, to) && !c.lost;
}
/** Wait at the current tile until going to `to` works with `slack` ticks of lateness to spare, then go. */
function waitAndGo(s: P3R1State, to: P, slack: number, log: number[]) {
  let open = 0;
  for (let w = 0; w < 300; w++) {
    let ok = true;
    for (let d = 0; d <= slack && ok; d++) ok = goesSafely(s, to, d);
    if (goesSafely(s, to, 0)) open++;
    if (ok) {
      log.push(w);
      return walkTo(s, to);
    }
    tick(s);
    if (s.lost) return false;
  }
  return false;
}

const WAIT_IN = { x: -8, y: -17 }; // west of the slot, outside the ring
const INSIDE = { x: 0, y: -1 }; // the touch tile on the north side
const HOME = { x: -1, y: -39 };

console.log(`hungry ${R.hungry.n}. Beacon ${R.beacon.level}, burns ${R.beacon.burn}/tick: out after ${Math.round(R.beacon.level / R.beacon.burn)} ticks (${((R.beacon.level / R.beacon.burn) * 0.6).toFixed(0)} s).`);
console.log(`Glow ${glowR(R.beacon.level).toFixed(2)} tiles, ring ${ringR(R.beacon.level).toFixed(2)}; at level 0 glow ${glowR(0.01).toFixed(2)}, ring ${ringR(0.01).toFixed(2)}.`);

// 1. How open is the way in: over one full lap of the ring, the share of ticks when setting off from outside the ring
// right now gets him to the post alive, for a few ring sizes (the board draws 4).
const N0 = R.hungry.n;
const SH0 = R.shades.n;
R.shades.n = 0; // the ring alone: the nightshades would take him while he waits in the dark
for (const n of [4, 6, 8, 10, 12]) {
  R.hungry.n = n;
  const s = newState();
  if (!walkTo(s, WAIT_IN)) {
    console.log(`1. n=${n}: couldn't reach the waiting spot (${s.lost?.why ?? "no path"}).`);
    continue;
  }
  const lap = Math.ceil((2 * Math.PI * ringR(s.level)) / R.hungry.ring);
  let ok = 0, run = 0;
  const runs: number[] = [];
  for (let t = 0; t < Math.min(lap, 200); t++) {
    if (goesSafely(s, INSIDE, 0)) ok++, run++;
    else if (run) runs.push(run), (run = 0);
    tick(s);
  }
  if (run) runs.push(run);
  console.log(`1. ${n} hungry: the way in from (${WAIT_IN.x},${WAIT_IN.y}) is open ${ok} of ${Math.min(lap, 200)} ticks (${Math.round((100 * ok) / Math.min(lap, 200))}%), lap ${lap} ticks. Windows: ${runs.join(", ") || "none"}.`);
}
R.hungry.n = N0;
R.shades.n = SH0;

// 2. The timing bot (no bait): wait outside, go in with N ticks of lateness to spare, touch, wait, come out, go home.
for (const slack of [0, 3, 6]) {
  let wins = 0;
  const ticks: number[] = [], why: Record<string, number> = {};
  for (let late = 0; late < 40; late += 2) {
    const s = newState();
    for (let i = 0; i < late; i++) tick(s);
    const w: number[] = [];
    const ok = walkTo(s, WAIT_IN) && waitAndGo(s, INSIDE, slack, w) && waitAndGo(s, WAIT_IN, slack, w) && walkTo(s, HOME, 120);
    if (ok && s.won >= 0) wins++, ticks.push(s.won);
    else why[s.lost?.why ?? "stuck"] = (why[s.lost?.why ?? "stuck"] ?? 0) + 1;
  }
  const avg = (a: number[]) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : "-");
  console.log(`2. Timing bot, ${R.hungry.n} hungry, ${slack} ticks of slack: cleared ${wins}/20 in ${avg(ticks)} ticks on average. Lost: ${JSON.stringify(why)}.`);
}

// 3. The plant: from the slot's inner tile, facing south past the wisp. How often does opening touch a hungry one; then
// the beat itself: open on a tick it touches one, pull, shut when the wisp lands, walk off west, and watch.
{
  const s = newState();
  const stand = { x: 0, y: -21 }, off = { x: -8, y: -21 };
  const ok = walkTo(s, stand);
  command(s, { t: "face", to: { x: 0, y: -19 } });
  const beam = beamTiles(stand, { x: 0, y: 1 }), far = beam[beam.length - 1]!;
  let touch = 0;
  const N = 120;
  for (let t = 0; t < N; t++) {
    const c = clone(s);
    command(c, { t: "open", on: true });
    tick(c);
    if (c.events.some((e) => e.startsWith("turn:"))) touch++;
    tick(s);
  }
  console.log(`\n3. The plant: reach the slot ${ok ? "ok" : "failed"} at tick ${s.tick - N}; the beam south from (0,-21) reaches (${far.x},${far.y}), ${Math.hypot(far.x, far.y).toFixed(0)} from the post (the band is ${(ringR(s.level) - 2.5).toFixed(1)} to ${(ringR(s.level) + 2.5).toFixed(1)} now). Opening touches a hungry one on ${touch} of ${N} ticks.`);
  // The beat: wait for a tick it touches one, then open and pull, shut when the wisp lands, walk off.
  for (let i = 0; i < 200; i++) {
    const c = clone(s);
    command(c, { t: "open", on: true });
    tick(c);
    if (c.events.some((e) => e.startsWith("turn:"))) break;
    tick(s);
  }
  command(s, { t: "open", on: true });
  command(s, { t: "pull", light: 0 });
  const t0 = s.tick;
  let landed = -1, turned = -1;
  const sees = R.glow + R.hungry.size / 2 - 0.5;
  let held = 0;
  for (let i = 0; i < 30 && !s.lost; i++) {
    tick(s);
    if (s.events.some((e) => e.startsWith("turn:")) && turned < 0) turned = s.tick - t0;
    if (s.events.includes("rest")) landed = s.tick - t0;
    const c = s.hungry.find((q) => q.mode === "shard");
    held = s.tick - t0;
    if (landed >= 0 && c && Math.hypot(c.x - s.lights[0]!.x, c.y - s.lights[0]!.y) <= sees) break;
  }
  command(s, { t: "open", on: false });
  const h = s.hungry.find((q) => q.mode === "shard" || q.mode === "food");
  const gap = h ? Math.hypot(h.x - s.rook.x, h.y - s.rook.y).toFixed(1) : "-";
  walkTo(s, off);
  for (let i = 0; i < 15 && !s.lost && !logged(s, "eat:", t0); i++) tick(s);
  const ate = logged(s, "eat:", t0) ? tickOf(logged(s, "eat:", t0)) - t0 : -1;
  console.log(`   The beat: a hungry one turned ${turned >= 0 ? `${turned} tick(s) after he opened` : "never"}; the wisp landed at his feet ${landed >= 0 ? `after ${landed} ticks` : "never"}; he held it open ${held} ticks; when he shut, the one that came was ${gap} from him; it ${ate >= 0 ? `started eating at tick ${ate}` : "never ate"}. ${s.lost ? `Lost: ${s.lost.why}.` : "He walked off alive."} Marks: ${R.warmth - s.warmth}.`);
}

// 4. The bait, relayed. A pull brings a wisp to his feet, so to leave one by the ring he pulls it to him, walks on, turns
// back and pulls again. Search the stands: the fewest pulls that leave each bait wisp where a passing body would see it.
function pullStands(w: P) {
  const out: { at: P; face: P }[] = [];
  for (let y = w.y - 8; y <= w.y + 8; y++)
    for (let x = w.x - 8; x <= w.x + 8; x++) {
      if (wall(x, y) || (x === w.x && y === w.y)) continue;
      const f = face8({ x, y }, w);
      if (!f || (x - w.x) * f.y !== (y - w.y) * f.x) continue;
      if (beamTiles({ x, y }, f).some((q) => q.x === w.x && q.y === w.y)) out.push({ at: { x, y }, face: f });
    }
  return out;
}
{
  const ring0 = ringR(R.beacon.level), sees = R.glow + R.hungry.size / 2, safe = ring0 + R.hungry.size / 2 + 1;
  for (const k of [1, 2]) {
    const w = P3R1_WISPS[k]!;
    let best: { r: number; chain: P[] } | null = null;
    for (const a of pullStands(w)) {
      const ra = Math.hypot(a.at.x, a.at.y);
      if (ra >= safe && (!best || ra < best.r)) best = { r: ra, chain: [a.at] };
      for (const b of pullStands(a.at)) {
        const rb = Math.hypot(b.at.x, b.at.y);
        if (rb >= safe && (!best || rb < best.r - 0.01)) best = { r: rb, chain: [a.at, b.at] };
      }
    }
    const r = best ? best.r : NaN;
    console.log(`${k === 1 ? "\n" : ""}4. Bait wisp ${k} at (${w.x},${w.y}), ${Math.hypot(w.x, w.y).toFixed(1)} out: in ${best?.chain.length ?? "-"} pull(s) (from ${best?.chain.map((p) => `(${p.x},${p.y})`).join(" then ") ?? "-"}) it can lie ${r.toFixed(1)} from the post. The ring is at ${ring0.toFixed(1)}, so a body passing sees it if that is within ${(ring0 + sees).toFixed(1)}: ${r <= ring0 + sees ? "yes" : "no"}.`);
    if (!best) continue;
    // Play it: walk, face, open, pull; shut when it lands; walk on; then back off and watch the ring.
    const s = newState();
    let ok = true;
    let from = w;
    for (const st of best.chain) {
      ok = ok && walkTo(s, st);
      if (!ok) break;
      command(s, { t: "face", to: from });
      command(s, { t: "open", on: true });
      command(s, { t: "pull", light: k });
      if (s.pull === null) ok = false;
      for (let i = 0; i < 8 && s.pull !== null && !s.lost; i++) tick(s);
      command(s, { t: "open", on: false });
      from = st;
    }
    const l = s.lights[k]!, t0 = s.tick, land = { x: l.x, y: l.y };
    const away = { x: Math.round(land.x * 1.15), y: Math.round(land.y * 1.15) };
    walkTo(s, wall(away.x, away.y) ? best.chain[0]! : away);
    let back = -1;
    for (let i = 0; i < 150 && !s.lost; i++) {
      tick(s);
      const e = logged(s, "eat:", t0);
      if (e && s.hungry[+e.split(":")[1]!]!.mode === "ring") {
        back = s.tick - t0;
        break;
      }
    }
    const left = logged(s, "turn:", t0) ? tickOf(logged(s, "turn:", t0)) - t0 : -1, ate = logged(s, "eat:", t0) ? tickOf(logged(s, "eat:", t0)) - t0 : -1;
    console.log(`   Played: ${ok ? "every pull worked" : "a pull failed"}, done at tick ${t0}; it lies at (${land.x.toFixed(0)},${land.y.toFixed(0)}). A hungry one left the ring ${left >= 0 ? `${left} ticks later` : "never"}, ate ${ate >= 0 ? `from ${ate}` : "never"}, was back on the ring ${back >= 0 ? `at ${back}` : "never"}. ${s.lost ? `He was lost: ${s.lost.why}.` : "He stayed alive."} Marks: ${R.warmth - s.warmth}.`);
  }
}

// 5. The nightshades: walk straight down the camp road to the slot's mouth, dark, and count marks.
{
  const s = newState();
  const ok = walkTo(s, { x: 0, y: -26 });
  let marks = R.warmth - s.warmth;
  console.log(`\n5. Down the camp road dark: ${ok ? "made it" : `lost (${s.lost?.why})`}, ${marks} marks, tick ${s.tick}.`);
  const s2 = newState();
  const ok2 = walkTo(s2, { x: -13, y: -29 }) && walkTo(s2, { x: 14, y: -24 });
  console.log(`   Across the field to both wisps, dark: ${ok2 ? "made it" : `lost (${s2.lost?.why})`}, ${R.warmth - s2.warmth} marks, tick ${s2.tick}.`);
}

// 6. A full clear the way the card means it: the plant makes the gap in, the natural gaps (or none) the way out.
function plantBeat(s: P3R1State) {
  if (!walkTo(s, { x: 0, y: -21 })) return false;
  command(s, { t: "face", to: { x: 0, y: -19 } });
  for (let i = 0; i < 250; i++) {
    const c = clone(s);
    command(c, { t: "open", on: true });
    step(c);
    if (c.events.some((e) => e.startsWith("turn:"))) break;
    tick(s);
    if (s.lost) return false;
  }
  command(s, { t: "open", on: true });
  command(s, { t: "pull", light: 0 });
  const sees = R.glow + R.hungry.size / 2 - 0.5;
  for (let i = 0; i < 30 && !s.lost; i++) {
    tick(s);
    const c = s.hungry.find((q) => q.mode === "shard"), l = s.lights[0]!;
    if (l.state === "lit" && !l.pulled && c && Math.hypot(c.x - l.x, c.y - l.y) <= sees) break;
  }
  command(s, { t: "open", on: false });
  return !s.lost && walkTo(s, { x: -6, y: -21 });
}
const OUT = { x: -8, y: -17 };
console.log("");
for (const n of [10, 12]) {
  R.hungry.n = n;
  for (const plan of ["plant", "timing"] as const)
    for (const slack of [0, 3]) {
      let wins = 0;
      const ticks: number[] = [], why: Record<string, number> = {};
      for (let late = 0; late < 40; late += 2) {
        const s = newState();
        for (let i = 0; i < late; i++) tick(s);
        const w: number[] = [];
        const ok =
          (plan === "plant" ? plantBeat(s) : walkTo(s, OUT)) && waitAndGo(s, INSIDE, slack, w) && waitAndGo(s, OUT, slack, w) && walkTo(s, HOME, 120);
        if (ok && s.won >= 0) wins++, ticks.push(s.won);
        else {
          const k = s.lost ? `${s.lost.why}${s.touched ? " (after the touch)" : ""}` : "stuck";
          why[k] = (why[k] ?? 0) + 1;
        }
      }
      const avg = (a: number[]) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : "-");
      console.log(`6. ${n} hungry, ${plan === "plant" ? "plant beat first" : "timing only"}, ${slack} ticks of slack: cleared ${wins}/20, in ${avg(ticks)} ticks (${(+avg(ticks) * 0.6 || 0).toFixed(0)} s). Lost: ${JSON.stringify(why)}.`);
    }
}
R.hungry.n = N0;
