import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EARNED, HELD_CLIPS, SKINS } from "../src/engine/skins.js";
import type { ServerMsg } from "../src/engine/protocol.js";
import { Room } from "../src/server/room.js";

const pub = join(import.meta.dirname, "../public");

describe("skins", () => {
  it("each has its model, with the clips, bones and marked cloth a skin needs, and a lobby picture for every guild", () => {
    for (const s of SKINS) {
      const b = readFileSync(join(pub, `models/${s.model}.glb`));
      const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { animations: { name: string }[]; nodes: { name: string }[] };
      expect(j.animations.map((a) => a.name)).toEqual(expect.arrayContaining(HELD_CLIPS.map((c) => `held-${c}`)));
      expect(j.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(["prop_R", "thigh_L", "shin_L", "thigh_R", "shin_R"]));
      // The cloth that takes the guild's colour is marked in the texture's alpha: a WebP says in its header whether it has one.
      const webp = b.indexOf("WEBPVP8X");
      expect(webp).toBeGreaterThan(0);
      expect(b[webp + 12]! & 0x10).toBe(0x10);
      for (const g of [0, 1, 2, 3]) expect(existsSync(join(pub, `sprites/skin-${s.id}-${g}.webp`))).toBe(true);
    }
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

  it("leaves out the skins nothing earns yet, but for the testing tools", async () => {
    const { earn, ownSkins } = await import("../src/client/skins.js");
    earn(EARNED.openWalk);
    expect(ownSkins().every((s) => s.from)).toBe(true);
    expect(ownSkins(true)).toEqual(SKINS);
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
