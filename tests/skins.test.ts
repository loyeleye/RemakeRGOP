import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EARNED, SKINS, dyed, skinById } from "../src/engine/skins.js";
import type { ServerMsg } from "../src/engine/protocol.js";
import { Room } from "../src/server/room.js";

const pub = join(import.meta.dirname, "../public");

describe("skins", () => {
  it("each has its model, with the clips and the hand a skin needs, and a lobby picture for every guild", () => {
    for (const s of SKINS) {
      const b = readFileSync(join(pub, `models/${s.model}.glb`));
      const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { animations: { name: string }[]; nodes: { name: string }[] };
      expect(j.animations.map((a) => a.name)).toEqual(expect.arrayContaining(["idle", "walk", "run", "pull", "push"]));
      expect(j.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(["hand_R", "foreArm_R"]));
      for (const g of [0, 1, 2, 3]) expect(existsSync(join(pub, `sprites/skin-${s.id}-${g}.webp`))).toBe(true);
    }
  });

  it("dyes the lamp hand's plum cloth, not her skin, jacket or lips", () => {
    const d = skinById("lamp-hand")!.dye;
    expect(dyed(d, 285, 0.35)).toBe(true);
    for (const h of [18, 55, 345]) expect(dyed(d, h, 0.6)).toBe(false);
  });
});

describe("a room's skins", () => {
  function join2(hello: object = {}) {
    const r = new Room("TEST", { every: () => () => {} });
    const got: ServerMsg[] = [];
    const conn = r.connect((m) => got.push(m));
    const say = (m: object) => conn.message(JSON.stringify(m));
    say({ t: "hello", name: "Ana", ...hello });
    r.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Ben" }));
    return { r, say, skin: (i = 0) => r.view().players[i]!.skin };
  }

  it("come in with the player, and everyone is told", () => {
    const { skin } = join2({ skin: "lamp-hand" });
    expect(skin()).toBe("lamp-hand");
    expect(skin(1)).toBeUndefined();
  });

  it("change in the lobby, and go back to the robe", () => {
    const { say, skin } = join2();
    say({ t: "skin", skin: "lamp-hand" });
    expect(skin()).toBe("lamp-hand");
    say({ t: "skin" });
    expect(skin()).toBeUndefined();
  });

  it("turn away one nobody knows, and any change once a round is on", () => {
    const { say, skin } = join2({ skin: "toString" });
    expect(skin()).toBeUndefined();
    say({ t: "skin", skin: { id: "lamp-hand" } });
    expect(skin()).toBeUndefined();
    say({ t: "start" });
    say({ t: "skin", skin: "lamp-hand" });
    expect(skin()).toBeUndefined();
  });
});

describe("what this player has earned", () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  });

  it("is nothing at first; beating the open walk gives the lamp hand, once", async () => {
    const { earn, hasEarned, ownSkins, wearSkin, wornSkin } = await import("../src/client/skins.js");
    wearSkin("lamp-hand");
    expect([ownSkins().length, wornSkin()]).toEqual([0, undefined]);
    expect(earn(EARNED.openWalk).map((s) => s.id)).toEqual(["lamp-hand"]);
    expect(earn(EARNED.openWalk)).toEqual([]);
    expect([hasEarned(EARNED.openWalk), wornSkin()]).toEqual([true, "lamp-hand"]);
    wearSkin(undefined);
    expect(wornSkin()).toBeUndefined();
  });

  it("counts a carved stone found before it earned anything, and survives a bad save", async () => {
    const { ownSkins } = await import("../src/client/skins.js");
    kept.set("lanternfall.skins", "{");
    expect(ownSkins()).toEqual([]);
    kept.clear();
    kept.set("lf-egg-stone", "1");
    expect(ownSkins().map((s) => s.id)).toEqual(["lamp-hand"]);
  });
});
