import { describe, expect, it } from "vitest";
import { DAYWALK, DAYWALK_RISE, DAYWALK_SIGN, DAYWALK_SIGN_READ, DAYWALK_THINGS, daywalkRows, roadY, walkSize, type Stretch } from "../src/engine/daywalk.js";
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
  it("the maps thread's boards: the road, a place to stand by every thing, the doorway and the sign's reading spot are open ground", () => {
    for (const n of [1, 2, 3, 4] as Stretch[]) {
      const rows = daywalkRows(n), { w, h } = walkSize(n);
      expect(rows.length).toBe(h);
      const { r } = room(n), b = r.state.game.board;
      for (let x = 0; x < w; x++) expect(b.passable({ x, y: roadY(n, x) }, Mover.Walker), `${n}: road ${x}`).toBe(true);
      for (const t of DAYWALK_THINGS[n]) {
        const near = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: t.at[0] + dx, y: t.at[1] + dy })));
        expect(near.some((q) => b.inside(q) && b.passable(q, Mover.Walker)), `${n}: ${t.id}`).toBe(true);
      }
    }
    const b3 = room(3).r.state.game.board, b4 = room(4).r.state.game.board;
    expect(b3.passable({ x: DAYWALK.hamlet.door[0], y: DAYWALK.hamlet.door[1] }, Mover.Walker)).toBe(true);
    expect(b4.passable({ x: DAYWALK_SIGN_READ[0], y: DAYWALK_SIGN_READ[1] }, Mover.Walker)).toBe(true);
    expect(b4.passable({ x: DAYWALK_SIGN[0], y: DAYWALK_SIGN[1] }, Mover.Walker)).toBe(false);
  });

  it("stretch 1: walking straight through, the lift talk is said on the move and the stretch ends at its far end", () => {
    const { r, said, tick, go, rook } = room(1);
    const end = walkSize(1).w - DAYWALK.endBefore;
    go(end + 1, roadY(1, end + 1));
    let n = 0;
    for (; n < 400 && !r.state.done; n++) tick();
    expect(r.state.done).toBe(true);
    expect(said.map((l) => l.text)).toEqual(DAYWALK.lift.map((l) => l.text));
    expect(said.every((l) => !l.draft)).toBe(true);
    expect(rook().pos.x).toBeGreaterThanOrEqual(end);
    expect((n * r.beatMs) / 1000).toBeLessThan(45);
  });

  it("she never stops and never waits: with him standing still she goes on, slower, to the end of the road", () => {
    const { r, tick, her } = room(1);
    const W = walkSize(1).w;
    let last = her().pos.x, stuck = 0, worst = 0;
    for (let i = 0; i < 400 && her().pos.x < W - 2; i++) {
      tick();
      stuck = her().pos.x === last ? stuck + 1 : 0;
      worst = Math.max(worst, stuck);
      last = her().pos.x;
    }
    expect(her().pos.x).toBe(W - 2);
    expect(worst).toBeLessThanOrEqual(4);
    expect(r.state.done).toBe(false);
  });

  it("the rise: walking up to its circle brings up the far view, the tower and the thread are tapped on the picture, and her line comes after", () => {
    const r = new DayWalkRoom(2, { every: () => () => {} }, () => 1);
    const said: string[] = [];
    const c = r.connect((m) => {
      if (m.t === "say") said.push(...m.lines.map((l) => l.text));
    });
    c.message(JSON.stringify({ t: "hello" }));
    const view = DAYWALK_THINGS[2][0]!, rook = r.state.game.players.find((p) => p.id === 1)!, fen = r.state.game.players.find((p) => p.id === 3)!;
    expect(view.kind).toBe("view");
    expect(r.storyView().daywalk!.things[0]).toMatchObject({ id: "view", live: true });
    c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: view.at[0], y: view.at[1] } } }));
    for (let i = 0; i < 150 && !r.state.panels; i++) r.onTick();
    expect(r.state.panels?.id).toBe("dw-rise");
    expect(r.state.risen).toBe(true);
    expect(Math.max(Math.abs(rook.pos.x - view.at[0]), Math.abs(rook.pos.y - view.at[1]))).toBeLessThanOrEqual(DAYWALK.reach);
    // The picture waits for his tap, and carries the two things to tap with their lines.
    const pic = PANELS["dw-rise"];
    expect(pic.tap).toBe(true);
    expect(pic.panels[0]!.spots!.map((sp) => [sp.id, sp.taps.map((g) => g.map((l) => l.text))])).toEqual([
      ["tower", [["That is a great deal of fire for nobody."], ["Who keeps a fire out there?", "Crews are paid to keep it fed."], ["It would take fifty lights a night to hold a fire that size.", "It is brighter than the city."]]],
      ["thread", [["From here it is thinner than a lamp wick."], [expect.any(String), expect.any(String)]]],
    ]);
    for (const sp of DAYWALK_RISE.spots) expect(sp.at.every((v) => v > sp.r && v < 1 - sp.r)).toBe(true);
    for (let i = 0; i < 60; i++) r.onTick();
    expect(r.state.panels?.id).toBe("dw-rise");
    expect(said).toEqual([]);
    // He taps on: the picture is down, her line follows, the circle is spent and the boy stands at his place on the rise.
    c.message(JSON.stringify({ t: "panels", done: r.state.panels!.n }));
    for (let i = 0; i < 80; i++) r.onTick();
    expect(said).toEqual(["Look at it while you walk, Salvage."]);
    expect(r.storyView().daywalk!.things[0]!.live).toBeUndefined();
    expect(fen.pos).toMatchObject({ x: DAYWALK.rise.fen[0], y: DAYWALK.rise.fen[1] });
    c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: view.at[0], y: view.at[1] } } }));
    for (let i = 0; i < 20; i++) r.onTick();
    expect(r.state.panels).toBeNull();
  });

  it("a thing answers a first tap with his thought and a second with an exchange; a tap made while a line is up is kept", () => {
    const { said, tick, go } = room(3);
    const lamp = DAYWALK_THINGS[3].find((t) => t.id === "lamp")!;
    go(lamp.at[0], lamp.at[1]);
    for (let i = 0; i < 150 && said.length < 1; i++) tick();
    expect(said[0]).toMatchObject({ who: "Rook", text: "Every one is trimmed and filled, and has a hood tied over it.", thought: true, draft: true });
    // A tap made while the thought is up is kept, and answered when it ends.
    go(lamp.at[0], lamp.at[1]);
    tick(1);
    expect(said.length).toBe(1);
    tick(40);
    expect(said.slice(1).map((l) => l.text)).toEqual(["A hooded lamp is no use to anyone.", "Covering every light they had did not hide them."]);
    // A third tap gives nothing.
    go(lamp.at[0], lamp.at[1]);
    tick(20);
    expect(said.length).toBe(3);
  });

  it("stretch 3: while he is in the yard behind the houses the boy stands in the doorway, and the last house has her line", () => {
    const { said, tick, go, rook, fen } = room(3);
    const lamp = DAYWALK_THINGS[3].find((t) => t.id === "lamp")!, [dx, dy] = DAYWALK.hamlet.door;
    go(lamp.at[0], lamp.at[1]);
    for (let i = 0; i < 150 && said.length < 1; i++) tick();
    expect(said[0]!.text).toBe("Every one is trimmed and filled, and has a hood tied over it.");
    tick(40);
    expect(fen().pos).toMatchObject({ x: dx, y: dy });
    const last = DAYWALK_THINGS[3].find((t) => t.id === "last")!;
    go(last.at[0], last.at[1] - 1);
    for (let i = 0; i < 150 && !said.some((l) => l.text.startsWith("There were forty")); i++) tick();
    expect(said.some((l) => l.text === "There were forty people here two winters ago.")).toBe(true);
    tick(30);
    expect(Math.max(Math.abs(fen().pos.x - rook().pos.x), Math.abs(fen().pos.y - rook().pos.y))).toBeLessThanOrEqual(2);
  });

  it("stretch 4: taking the road skips the sign, and it ends when he comes up to her at the end of the road, even with him there first", () => {
    const { r, said, shown, tick, go } = room(4);
    const bx = walkSize(4).w - 2;
    // He is the faster: he gets to her last tile before she does, the boy beside him.
    go(bx, roadY(4, bx));
    for (let i = 0; i < 400 && !r.state.done; i++) tick();
    expect(r.state.done).toBe(true);
    expect(said.length).toBe(0);
    expect(shown.length).toBe(0);
    expect(r.state.phase).toBe("none");
  });

  it("the sign tapped from beside it: its words go to the page at once, and stay up until the page says he tapped", () => {
    const r = new DayWalkRoom(4, { every: () => () => {} }, () => 1);
    const views: (string | undefined)[] = [];
    const c = r.connect((m) => {
      if (m.t === "room") views.push(m.room.story?.panels?.id);
    });
    c.message(JSON.stringify({ t: "hello" }));
    const rook = r.state.game.players.find((p) => p.id === 1)!;
    rook.pos = rook.prev = { x: DAYWALK_SIGN_READ[0], y: DAYWALK_SIGN_READ[1] };
    c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: DAYWALK_SIGN[0], y: DAYWALK_SIGN[1] } } }));
    expect(views[views.length - 1]).toBe("dw-sign");
    expect(PANELS["dw-sign"].tap).toBe(true);
    // Far longer than the pictures' own time: the room is still waiting.
    for (let i = 0; i < 100; i++) r.onTick();
    expect(r.state.panels?.id).toBe("dw-sign");
    expect(r.state.phase).toBe("words");
    c.message(JSON.stringify({ t: "panels", done: r.state.panels!.n }));
    r.onTick();
    expect(r.state.phase).toBe("in");
  });

  it("a tap on ground he cannot stand on sends him to the nearest ground he can: by the sign, after the scene, he is never left standing", () => {
    const { r, tick, go, rook } = room(4);
    const b = r.state.game.board, [sx, sy] = DAYWALK_SIGN;
    go(sx, sy);
    for (let i = 0; i < 700 && r.state.phase !== "back"; i++) tick();
    expect(r.state.phase).toBe("back");
    // Closed ground a few tiles off the path, either side of him.
    const from = { ...rook().pos };
    const closed = [-8, -7, -6, -5, 5, 6, 7, 8].map((dx) => ({ x: from.x + dx, y: from.y + 3 })).filter((q) => b.inside(q) && !b.passable(q, Mover.Walker));
    expect(closed.length).toBeGreaterThan(0);
    for (const q of closed) {
      go(q.x, q.y);
      tick(14);
      // He stands on the open tile nearest the tap.
      let best = Infinity;
      for (let dy = -DAYWALK.snap; dy <= DAYWALK.snap; dy++) for (let dx = -DAYWALK.snap; dx <= DAYWALK.snap; dx++) if (b.inside({ x: q.x + dx, y: q.y + dy }) && b.passable({ x: q.x + dx, y: q.y + dy }, Mover.Walker)) best = Math.min(best, Math.hypot(dx, dy));
      expect(Math.hypot(rook().pos.x - q.x, rook().pos.y - q.y), `tap at ${q.x},${q.y}`).toBeCloseTo(best, 5);
    }
    expect(rook().pos).not.toEqual(from);
  });

  it("stretch 4, the sign: tapped, its words come up, Fen runs back, she walks in, the shapes step back, seven lines in order, and control comes back", () => {
    const { r, said, shown, tick, go, rook, her, fen } = room(4);
    const [sx, sy] = DAYWALK_SIGN;
    go(sx, sy);
    for (let i = 0; i < 120 && r.state.phase === "none"; i++) tick();
    expect(r.state.phase).not.toBe("none");
    // She stood at her mark past the fork while he was down the path.
    expect(her().pos.x).toBeLessThanOrEqual(DAYWALK.fork.mark);
    // The view opens to hold him and the two coming.
    tick(3);
    expect(r.storyView().daywalk!.eye).toBeDefined();
    for (let i = 0; i < 600 && r.state.phase !== "back"; i++) tick();
    expect(r.state.phase).toBe("back");
    expect(shown).toEqual(["dw-sign", "dw-sign-boy", "dw-sign-stepback", "dw-sign-l1", "dw-sign-l23", "dw-sign-l6", "dw-sign-l7", "dw-sign-hold"]);
    expect(r.state.stepped).toBe(true);
    // Lines 4 and 5 play over the map; the rest ride their pictures.
    expect(said.map((l) => l.text)).toEqual(DAYWALK.sign.lines.slice(3, 5).map((l) => l.text));
    const onPics = ["dw-sign-l1", "dw-sign-l23", "dw-sign-l6", "dw-sign-l7"].flatMap((id) => PANELS[id as "dw-sign-l1"].panels.map((p) => (p as { line?: { text: string } }).line?.text));
    expect(onPics).toEqual([0, 1, 2, 5, 6].map((i) => DAYWALK.sign.lines[i]!.text));
    expect(Math.max(Math.abs(fen().pos.x - rook().pos.x), Math.abs(fen().pos.y - rook().pos.y))).toBeLessThanOrEqual(4);
    expect(r.storyView().daywalk!.eye).toBeUndefined();
    // The dark ground past the sign stops him short of the shapes.
    const [hx, hy] = DAYWALK.fork.shapes[0]!;
    go(hx, hy);
    tick(30);
    expect(rook().pos.y).toBeGreaterThan(hy + 1);
    // Back to the road and on to its end.
    const bx = walkSize(4).w - 3;
    go(bx, roadY(4, bx));
    for (let i = 0; i < 700 && !r.state.done; i++) tick();
    expect(r.state.phase).toBe("over");
    expect(r.storyView().daywalk!.cold).toBe(0);
    expect(r.state.done).toBe(true);
  });
});
