import { afterEach, describe, expect, it, vi } from "vitest";
import { carried, pickupName } from "../src/client/inventory.js";
import { TRAIL } from "../src/engine/roadwalk.js";
import { holdClocks, realClock } from "../src/server/room.js";

describe("story mode's inventory (a rough)", () => {
  afterEach(() => (holdClocks(false), vi.useRealTimers()));

  it("holds only what he has: no empty slots, no totals, no sights, never a light", () => {
    expect(carried({ trail: [], coin: [], perPile: 3 })).toEqual([]);
    const sights = TRAIL.filter((f) => f.sight).map((f) => f.id);
    expect(carried({ trail: sights, coin: [], perPile: 3 })).toEqual([]);
    const all = carried({ trail: TRAIL.map((f) => f.id), coin: ["A4", "C8"], perPile: 3 });
    expect(all.map((t) => t.name)).toEqual(["Lode Fragments", "Coin", "Glass piece", "Trimming tool", "Luck ribbon"]);
    const piles = TRAIL.filter((f) => f.kind === "fragments").length;
    expect(all.find((t) => t.id === "fragments")!.n).toBe(piles * 3);
    expect(all.find((t) => t.id === "coin")!.n).toBe(2);
    for (const t of all) expect(t.does.length && t.where.length).toBeTruthy();
    // Lode Fragments and coin are counts at the top, not cards in a group.
    expect(all.filter((t) => !t.group).map((t) => t.id)).toEqual(["fragments", "coin"]);
    expect(all.find((t) => t.id === "glass")!.does).toBe("A piece of smoked glass.");
    expect(all.some((t) => /light|lamp\b|wisp/i.test(t.name))).toBe(false);
  });

  it("says where each glass piece came from, and groups show once they hold something", () => {
    const one = carried({ trail: ["glass-door"], coin: [], perPile: 3 });
    expect(one).toHaveLength(1);
    expect(one[0]!.where).toBe("Found behind the broken door.");
    expect(new Set(one.map((t) => t.group))).toEqual(new Set(["Upgrades"]));
    const two = carried({ trail: ["glass-camp", "glass-door"], coin: [], perPile: 3 });
    expect(two[0]!.where).toBe("Found at the old camp and behind the broken door.");
  });

  it("notes pickups, not sights", () => {
    expect(pickupName("ribbon")).toBe("Luck ribbon");
    expect(pickupName("lode-1")).toBe("Lode Fragments");
    expect(pickupName("bedroll-1")).toBeNull();
    expect(pickupName("door-scratches")).toBeNull();
  });

  it("the game waits while it is open", () => {
    vi.useFakeTimers();
    let n = 0;
    const stop = realClock.every(600, () => n++);
    vi.advanceTimersByTime(1800);
    expect(n).toBe(3);
    holdClocks(true);
    vi.advanceTimersByTime(6000);
    expect(n).toBe(3);
    holdClocks(false);
    vi.advanceTimersByTime(600);
    expect(n).toBe(4);
    stop();
  });
});
