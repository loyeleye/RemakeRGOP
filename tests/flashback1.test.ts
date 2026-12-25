import { existsSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { FB1, PASTS } from "../src/client/part2.js";

const lines = () => ["f1", "f1b"].flatMap((id) => PASTS[id]!.pictures.flatMap((m) => (m.lines ?? []).map((l) => ({ slot: m.slot, ...l }))));
afterEach(() => void (FB1.take = 1));

describe("the first flashback's lines", () => {
  it("take E is what plays: 40 lines in the pictures (the scores line is the trial's), drafts but Ladi's three", () => {
    const all = lines();
    expect(all.length).toBe(40);
    expect(all.filter((l) => !l.draft).map((l) => l.text)).toEqual(["Worse than you? That'll be difficult.", "Coat on top where you can reach it, Trainee Eight. We're called before light.", "Here!"]);
    // The friend has two lines, one at the lamps and one at night, and none outside the hall.
    expect(all.filter((l) => l.who[0] === "The friend").map((l) => l.slot)).toEqual(["fb1-f3", "fb1-f7"]);
    // F5b's order: her collar, Odile, Brin, her number.
    expect(all.filter((l) => l.slot === "fb1-f5b").map((l) => l.who[0])).toEqual(["The girl", "Trainee Four", "Trainee", "An examiner"]);
    // F7 ends on the sister.
    expect(all.filter((l) => l.slot === "fb1-f7").at(-1)!.who[0]).toBe("The sister");
    const text = all.map((l) => l.text).join(" ");
    for (const gone of ["shoes were", "Answer when you're called", "Watch her hands"]) expect(text).not.toContain(gone);
    // Nobody says "stop", "enough" or "dear", and her name is first heard at the officer's call.
    expect(text).not.toMatch(/\b(stop|enough|dear)\b/i);
    expect(all.findIndex((l) => l.text.includes("Hesta"))).toBe(all.length - 2);
    expect(all.at(-1)!.text).toBe("Here!");
  });

  it("the 46 lines before it are one dial away", () => {
    FB1.take = 0;
    const all = lines();
    expect(all.length).toBe(45);
    expect(all[0]!.text).toBe("She's not going to.");
    expect(all.some((l) => l.text === "Answer when you're called.")).toBe(true);
  });
});

describe("the first flashback's glow", () => {
  it("is asked for on exactly the pictures that have a glow mask", () => {
    const pics = ["f1", "f1b"].flatMap((id) => PASTS[id]!.pictures).filter((m) => m.slot);
    expect(pics.filter((m) => m.glow).map((m) => m.slot)).toEqual(["fb1-f3", "fb1-f7"]);
    for (const m of pics) expect(existsSync(`public/story/${m.slot}-glow.webp`), m.slot).toBe(!!m.glow);
  });
});
