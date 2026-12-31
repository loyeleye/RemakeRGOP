import { describe, expect, it } from "vitest";
import { HUNTERS as H, HUNTERS_ROWS, huntersOpen } from "../src/engine/hunters.js";
import { TICK_MS } from "../src/engine/game.js";
import { HuntersRoom, type HuntersAct, type HuntersBotView } from "../src/server/hunters.js";
import { clearLine, huntersStandIn } from "./hunters-bot.js";

const T = (s: number) => Math.round((s * 1000) / TICK_MS);
const room = (seed = 5) => {
  const r = new HuntersRoom({ every: () => () => {} } as never, () => seed);
  r.start();
  return r;
};
const run = (r: HuntersRoom, n: number) => {
  for (let t = 0; t < n && !r.botView().end; t++) r.onTick();
  return r.botView().end;
};
const min = (ticks: number) => ((ticks * TICK_MS) / 60000).toFixed(1);
const home = { x: H.home[0], y: H.home[1] };

/** Random play: walks to random tiles, now and then straight at him, and opens and shuts the lantern at random. */
function wander(seed: number) {
  let s = seed || 1, to = { x: 10, y: 10 }, open = false, hold = 0;
  const rnd = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
  return (v: HuntersBotView): HuntersAct => {
    if (rnd() < 0.08) open = !open;
    if (--hold <= 0 || Math.hypot(v.rook.x - to.x, v.rook.y - to.y) < 1) {
      hold = 5 + Math.floor(rnd() * 15);
      do to = rnd() < 0.35 ? { x: Math.round(v.leader.x + rnd() * 4 - 2), y: Math.round(v.leader.y + rnd() * 4 - 2) } : { x: 1 + Math.floor(rnd() * (H.w - 2)), y: 1 + Math.floor(rnd() * (H.h - 2)) };
      while (!huntersOpen(to.x, to.y));
    }
    return { to, lantern: open };
  };
}

describe("the hunters' yard (rough)", () => {
  it("the board: a walled yard 36 by 24, the first mark 14 off, the second behind a line of posts, the second fire beside the third's way", () => {
    expect(HUNTERS_ROWS).toHaveLength(H.h);
    expect(HUNTERS_ROWS[0]).toHaveLength(H.w);
    const [a, b, c] = H.drills.map((d) => ({ x: d.mark[0], y: d.mark[1] }));
    expect(Math.hypot(a!.x - home.x, a!.y - home.y)).toBeCloseTo(14, 0);
    // No straight way from the brazier to the second mark: the posts are in it.
    expect(clearLine(home, b!)).toBe(false);
    // The second fire: off the straight way to the third mark, but near enough to it to pull him.
    const f = { x: H.fire.at[0], y: H.fire.at[1] }, ux = (c!.x - home.x) / Math.hypot(c!.x - home.x, c!.y - home.y), uy = (c!.y - home.y) / Math.hypot(c!.x - home.x, c!.y - home.y);
    const off = Math.abs((f.x - home.x) * uy - (f.y - home.y) * ux);
    expect(off).toBeGreaterThan(2);
    expect(off).toBeLessThan(H.fire.near);
    for (const d of H.drills) expect(huntersOpen(d.mark[0], d.mark[1])).toBe(true);
  });

  it("proof 1 and 3: the stand-in does each drill with no opening longer than 4 s, and how long the three take", () => {
    const r = room(), s = huntersStandIn();
    r.bot = s.bot;
    expect(run(r, 4000)).toBe(true);
    for (const d of H.drills) expect(r.times[`done-${d.id}`]).toBeDefined();
    expect(r.lunges.filter((l) => l.tagged)).toHaveLength(0);
    expect(r.longestOpen * (TICK_MS / 1000)).toBeLessThanOrEqual(4);
    console.log(`hunters' yard: stand-in ${min(r.times.end!)} min; drills done at ${H.drills.map((d) => min(r.times[`done-${d.id}`]!)).join(", ")} min; longest opening ${((r.longestOpen * TICK_MS) / 1000).toFixed(1)} s; started again ${JSON.stringify(r.againBy)}`);
  });

  it("proof 1: any drill walked with the lantern open the whole way is tagged before the mark (he gains while the light is on him)", () => {
    for (let i = 0; i < H.drills.length; i++) {
      const r = room();
      for (let k = 0; k < i; k++) {
        r.debug("next");
        for (let t = 0; t < 3; t++) r.onTick();
      }
      expect(r.drill).toBe(i);
      r.bot = huntersStandIn({ alwaysOpen: true }).bot;
      for (let t = 0; t < T(120) && !r.again.tag && r.drill === i; t++) r.onTick();
      expect(r.drill, H.drills[i]!.name).toBe(i);
      expect(r.again.tag, H.drills[i]!.name).toBe(1);
      const l = r.lunges.find((q) => q.tagged)!, m = H.drills[i]!.mark;
      console.log(`hunters' yard, ${H.drills[i]!.name}, lantern never shut: tagged ${((l.at * TICK_MS) / 1000).toFixed(0)} s in, ${Math.hypot(r.leader.x - m[0], r.leader.y - m[1]).toFixed(1)} tiles short of the mark${r.again.fire ? `, after taking the fire ${r.again.fire} times` : ""}`);
    }
  });

  it("the second fire: led past it too far ahead, he takes it, and the third drill starts again", () => {
    const r = room();
    r.bot = huntersStandIn().bot;
    for (let t = 0; t < 4000 && r.drill < 2; t++) r.onTick();
    for (let t = 0; t < T(3); t++) r.onTick();
    // Now lead him with the lantern open from far ahead, along the straight way, as if the fire weren't there.
    const c = { x: H.drills[2]!.mark[0], y: H.drills[2]!.mark[1] };
    r.bot = (v) => {
      const d = Math.hypot(c.x - v.leader.x, c.y - v.leader.y) || 1, u = { x: (c.x - v.leader.x) / d, y: (c.y - v.leader.y) / d };
      const to = { x: Math.round(v.leader.x + u.x * 6), y: Math.round(v.leader.y + u.y * 6) };
      return { to: huntersOpen(to.x, to.y) ? to : c, lantern: true };
    };
    for (let t = 0; t < T(60) && !r.again.fire; t++) r.onTick();
    expect(r.again.fire).toBe(1);
    expect(r.againBy[2]!.fire).toBe(1);
  });

  it("kept turning against a post with nowhere to go, he holds his gaze and then lunges", () => {
    const r = room();
    // Him a little way out toward the posts; Rook behind them, lantern open, standing still: he comes straight at the light and
    // stops at a post, well short of him.
    (r as unknown as { leader: { x: number; y: number; face: number } }).leader = { x: 22, y: 12, face: 0 };
    const spot = { x: H.posts.x + 3, y: 10 };
    r.bot = (v) => ({ to: spot, lantern: Math.hypot(v.rook.x - spot.x, v.rook.y - spot.y) < 1 });
    for (let t = 0; t < T(40) && !r.lunges.length; t++) r.onTick();
    expect(r.lunges.length).toBe(1);
    expect(r.lunges[0]!.why).toBe("restless");
    expect(r.lunges[0]!.warned).toBeGreaterThanOrEqual(H.eye.ticks);
    expect(r.lunges[0]!.tagged).toBe(false);
  });

  it("proof 3: a careless player: how long, and which drill is started again most", () => {
    const by = H.drills.map(() => ({ tag: 0, home: 0, fire: 0 })), times: number[] = [];
    for (const seed of [2, 5, 9, 14, 23, 31, 46, 58, 63, 88]) {
      const r = room(seed);
      r.bot = huntersStandIn({ slip: 0.03, seed }).bot;
      expect(run(r, 8000), `seed ${seed}`).toBe(true);
      times.push(r.times.end!);
      r.againBy.forEach((a, i) => ((by[i]!.tag += a.tag), (by[i]!.home += a.home), (by[i]!.fire += a.fire)));
      for (const l of r.lunges) expect(l.warned).toBeGreaterThanOrEqual(H.eye.ticks);
    }
    times.sort((a, b) => a - b);
    console.log(`hunters' yard, careless player, 10 plays: ${min(times[0]!)} to ${min(times[times.length - 1]!)} min (middle ${min(times[5]!)}); started again, by drill: ${H.drills.map((d, i) => `${d.name} ${JSON.stringify(by[i])}`).join("; ")}`);
  });

  it("proof 2: the lunge never comes without its warning, after random play; and the stand-in can still finish", () => {
    let all = 0, tags = 0;
    for (const seed of [3, 17, 29, 41, 77]) {
      const r = room(seed);
      r.bot = wander(seed);
      run(r, T(180));
      for (const l of r.lunges) expect(l.warned, `seed ${seed}`).toBeGreaterThanOrEqual(H.eye.ticks);
      all += r.lunges.length;
      tags += r.lunges.filter((l) => l.tagged).length;
      r.bot = huntersStandIn().bot;
      expect(run(r, 6000), `seed ${seed}`).toBe(true);
      console.log(`hunters' yard random ${seed}: 3 min random, then the stand-in; lunges ${r.lunges.length} (tagged ${r.lunges.filter((l) => l.tagged).length}), started again ${JSON.stringify(r.againBy)}`);
    }
    expect(all).toBeGreaterThan(0);
    expect(tags).toBeGreaterThan(0);
  });
});
