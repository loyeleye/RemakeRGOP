import { describe, expect, it } from "vitest";
import { DAYWALK, DAYWALK_SIGN, DAYWALK_THINGS, daywalkRows, roadY, type Stretch } from "../src/engine/daywalk.js";
import { Mover } from "../src/engine/board.js";
import { PANELS } from "../src/engine/panels.js";
import { DayWalkRoom } from "../src/server/daywalk.js";

function room(n: Stretch) {
  const said: { who: string; text: string; thought?: boolean; draft?: boolean }[] = [], shown: string[] = [];
  const r = new DayWalkRoom(n, { every: () => () => {} }, () => 1);
  const c = r.connect((m) => {
    if (m.t === "say") said.push(...m.lines);
  });
  c.message(JSON.stringify({ t: "hello" }));
  const tick = (k = 1) => {
    for (let i = 0; i < k; i++) {
      const p = r.state.panels;
      if (p) (shown[shown.length - 1] === p.id ? 0 : shown.push(p.id)), c.message(JSON.stringify({ t: "panels", done: p.n }));
      r.onTick();
    }
  };
  const go = (x: number, y: number) => c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x, y } } }));
  const rook = () => r.state.game.players.find((p) => p.id === 1)!;
  const her = () => r.state.game.players.find((p) => p.id === 2)!;
  const fen = () => r.state.game.players.find((p) => p.id === 3)!;
  return { r, said, shown, tick, go, rook, her, fen };
}

describe("Part 2, the day walk between runs 5 and 6", () => {
  it("the stand-in boards: the road, every thing and the side path stand on open ground", () => {
    for (const n of [1, 2, 3, 4] as Stretch[]) {
      const rows = daywalkRows(n);
      expect(rows.length).toBe(DAYWALK.h);
      const { r } = room(n), b = r.state.game.board;
      for (let x = 0; x < DAYWALK.w; x++) expect(b.passable({ x, y: roadY(n, x) }, Mover.Walker), `${n}: road ${x}`).toBe(true);
      for (const t of DAYWALK_THINGS[n]) expect(b.passable({ x: t.at[0], y: t.at[1] + 1 }, Mover.Walker), `${n}: ${t.id}`).toBe(true);
    }
  });

  it("stretch 1: walking straight through, the lift talk is said on the move and the stretch ends at its far end", () => {
    const { r, said, tick, go, rook } = room(1);
    go(DAYWALK.endX + 1, roadY(1, DAYWALK.endX + 1));
    let n = 0;
    for (; n < 400 && !r.state.done; n++) tick();
    expect(r.state.done).toBe(true);
    expect(said.map((l) => l.text)).toEqual(DAYWALK.lift.map((l) => l.text));
    expect(said.every((l) => !l.draft)).toBe(true);
    expect(rook().pos.x).toBeGreaterThanOrEqual(DAYWALK.endX);
    // About 25 seconds at this pace.
    expect((n * r.beatMs) / 1000).toBeLessThan(40);
  });

  it("she never stops and never waits: with him standing still she goes on, slower, to the end of the road", () => {
    const { r, tick, her } = room(1);
    let last = her().pos.x, stuck = 0, worst = 0;
    for (let i = 0; i < 300 && her().pos.x < DAYWALK.w - 2; i++) {
      tick();
      stuck = her().pos.x === last ? stuck + 1 : 0;
      worst = Math.max(worst, stuck);
      last = her().pos.x;
    }
    expect(her().pos.x).toBe(DAYWALK.w - 2);
    expect(worst).toBeLessThanOrEqual(4);
    expect(r.state.done).toBe(false);
  });

  it("a thing answers a first tap with his thought, a second with an exchange, and standing by it brings her line unasked", () => {
    const { said, tick, go, rook, fen, r } = room(2);
    const tower = DAYWALK_THINGS[2].find((t) => t.id === "tower")!, thread = DAYWALK_THINGS[2].find((t) => t.id === "thread")!;
    go(tower.at[0], tower.at[1]);
    for (let i = 0; i < 80 && said.length < 1; i++) tick();
    expect(said[0]).toMatchObject({ who: "Rook", text: "That is a great deal of fire for nobody.", thought: true, draft: true });
    // The rise's view came up on the way, and Fen is beside him from here.
    expect(r.state.risen).toBe(true);
    tick(20);
    expect(Math.max(Math.abs(fen().pos.x - rook().pos.x), Math.abs(fen().pos.y - rook().pos.y))).toBeLessThanOrEqual(2);
    go(tower.at[0], tower.at[1]);
    tick(30);
    go(tower.at[0], tower.at[1]);
    tick(30);
    expect(said.map((l) => l.text)).toEqual(["That is a great deal of fire for nobody.", "Who keeps a fire out there?", "Crews are paid to keep it fed.", "It would take fifty lights a night to hold a fire that size.", "It is brighter than the city."]);
    // A fourth tap gives nothing.
    go(tower.at[0], tower.at[1]);
    tick(20);
    expect(said.length).toBe(5);
    // Standing by the thread of light.
    go(thread.at[0] + 1, thread.at[1] + 1);
    tick(40);
    expect(said[said.length - 1]!.text).toBe("Look at it while you walk, Salvage.");
  });

  it("stretch 4: taking the road skips the sign, and it ends when he comes up to her at the dead brazier", () => {
    const { r, said, shown, tick, go } = room(4);
    const bx = DAYWALK.fork.brazier - 2;
    go(bx, roadY(4, bx));
    for (let i = 0; i < 400 && !r.state.done; i++) tick();
    expect(r.state.done).toBe(true);
    expect(said.length).toBe(0);
    expect(shown.length).toBe(0);
    expect(r.state.phase).toBe("none");
  });

  it("stretch 4, the sign: tapped, its words come up, Fen runs back, she walks in, the shapes step back, seven lines in order, and control comes back", () => {
    const { r, said, shown, tick, go, rook, her, fen } = room(4);
    const [sx, sy] = DAYWALK_SIGN;
    go(sx, sy);
    for (let i = 0; i < 120 && r.state.phase === "none"; i++) tick();
    expect(r.state.phase).not.toBe("none");
    // She stood at her mark past the fork while he was down the path.
    expect(her().pos.x).toBeLessThanOrEqual(DAYWALK.fork.x + DAYWALK.fork.mark);
    for (let i = 0; i < 600 && r.state.phase !== "back"; i++) tick();
    expect(r.state.phase).toBe("back");
    expect(shown).toEqual(["dw-sign", "dw-sign-boy", "dw-sign-stepback", "dw-sign-l1", "dw-sign-l23", "dw-sign-l6", "dw-sign-l7", "dw-sign-hold"]);
    expect(r.state.stepped).toBe(true);
    // Lines 4 and 5 play over the map; the rest ride their pictures.
    expect(said.map((l) => l.text)).toEqual(DAYWALK.sign.lines.slice(3, 5).map((l) => l.text));
    const onPics = ["dw-sign-l1", "dw-sign-l23", "dw-sign-l6", "dw-sign-l7"].flatMap((id) => PANELS[id as "dw-sign-l1"].panels.map((p) => (p as { line?: { text: string } }).line?.text));
    expect(onPics).toEqual([0, 1, 2, 5, 6].map((i) => DAYWALK.sign.lines[i]!.text));
    expect(Math.max(Math.abs(fen().pos.x - rook().pos.x), Math.abs(fen().pos.y - rook().pos.y))).toBeLessThanOrEqual(4);
    // He cannot go past the soft wall.
    go(sx + DAYWALK.fork.wall + 3, sy - 3);
    tick(20);
    expect(rook().pos.x).toBeLessThanOrEqual(sx + DAYWALK.fork.wall);
    // Back to the road and on to the brazier.
    const bx = DAYWALK.fork.brazier - 2;
    go(bx, roadY(4, bx));
    for (let i = 0; i < 500 && !r.state.done; i++) tick();
    expect(r.state.phase).toBe("over");
    expect(r.storyView().daywalk!.cold).toBe(0);
    expect(r.state.done).toBe(true);
  });
});
