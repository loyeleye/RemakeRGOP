import { describe, expect, it } from "vitest";
import { CAMP_LIGHTS, CREW } from "../src/engine/camp.js";
import type { ServerMsg } from "../src/engine/protocol.js";
import { TEASER, teaserOrder } from "../src/engine/teaser.js";
import { TeaserRoom } from "../src/server/teaser.js";
import { PART2 } from "../src/client/part2.js";

function room() {
  const r = new TeaserRoom({ every: () => () => {} }, () => 3), sent: ServerMsg[] = [];
  r.connect((m) => sent.push(m)).message(JSON.stringify({ t: "hello" }));
  const heard = () => sent.flatMap((m) => (m.t === "say" ? m.lines : []));
  const camp = () => sent.flatMap((m) => (m.t === "room" && m.room.story?.camp ? [m.room.story.camp] : [])).at(-1)!;
  return { r, sent, heard, camp };
}

describe("Part 2's teaser after the end: the crew's camp", () => {
  it("has the five of the crew at the fire, and neither Rook, the boy nor anyone else", () => {
    const { r } = room();
    expect(r.state.game.players.map((p) => p.name).sort()).toEqual([CREW.outrider, CREW.cook, CREW.lantern, CREW.gate, CREW.lamp].sort());
  });

  it("puts the lamps out one at a time, the farthest from the fire first, then the fire, then black, then it is over", () => {
    const { r, camp } = room(), order = teaserOrder(), seen: number[][] = [];
    expect(order).toHaveLength(CAMP_LIGHTS.filter((l) => !l.fire).length);
    const far = (i: number) => Math.hypot(CAMP_LIGHTS[i]!.at[0] - TEASER.fire[0], CAMP_LIGHTS[i]!.at[1] - TEASER.fire[1]);
    for (let i = 1; i < order.length; i++) expect(far(order[i]!)).toBeLessThanOrEqual(far(order[i - 1]!));
    let fireAt = -1, blackAt = -1, lastLampAt = -1, stillFrom = -1, stillTo = -1, ticks = 0;
    for (let n = 0; n < 600 && !r.state.done; n++) {
      r.onTick();
      ticks = n;
      const t = camp().teaser!;
      if (!seen.length || seen.at(-1)!.length !== t.out.length) seen.push([...t.out]);
      if (lastLampAt < 0 && t.out.length === order.length) lastLampAt = n;
      if (fireAt < 0 && t.fire) fireAt = n;
      if (blackAt < 0 && t.black) blackAt = n;
      if (t.still) (stillFrom = stillFrom < 0 ? n : stillFrom), (stillTo = n);
    }
    expect(r.state.done).toBe(true);
    expect(seen.map((s) => s.length)).toEqual(Array.from({ length: order.length + 1 }, (_, i) => i));
    expect(seen.at(-1)).toEqual(order);
    expect(fireAt).toBeGreaterThan(lastLampAt);
    expect(blackAt).toBeGreaterThan(fireAt);
    // The last picture: up over the black a moment after it, down again before the end, black after it.
    expect(stillFrom).toBeGreaterThan(blackAt);
    expect((stillTo - stillFrom + 1) * TEASER.beatMs).toBeGreaterThanOrEqual(TEASER.still.up * 1000 - TEASER.beatMs);
    expect((ticks - stillTo) * TEASER.beatMs).toBeGreaterThanOrEqual(TEASER.hold * 1000 - TEASER.beatMs);
    expect(camp().teaser!.still).toBeUndefined();
    expect(camp().done).toBe(true);
  });

  it("says Outrider's two lines before any lamp goes, then the lamp hand's as they go, and nothing names her", () => {
    const { r, heard, camp } = room();
    const at: { text: string; out: number }[] = [];
    for (let n = 0; n < 600 && !r.state.done; n++) {
      r.onTick();
      while (at.length < heard().length) at.push({ text: heard()[at.length]!.text, out: camp().teaser!.out.length });
    }
    expect(heard().map((l) => `${l.who}: ${l.text}`)).toEqual([...TEASER.lines, TEASER.hand].map((l) => `${l.who}: ${l.text}`));
    expect(at[0]!.out).toBe(0);
    expect(at[1]!.out).toBe(0);
    expect(at[2]!.out).toBe(TEASER.lamps.lineAt);
    // Outrider's second line is agreed (no draft mark); the other two are drafts.
    expect(heard().map((l) => !!l.draft)).toEqual([true, false, true]);
    for (const l of heard()) expect(l.text).not.toMatch(/Solenne|Hush|\bshe\b/i);
  });

  it("comes after the last hub night and before the end card", () => {
    const i = PART2.findIndex((p) => p.id === "teaser");
    expect(PART2[i - 1]!.id).toBe("h4");
    expect(PART2[i + 1]!.id).toBe("end");
  });
});
