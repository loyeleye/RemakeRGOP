import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FILMS, type FilmLine } from "../src/engine/film.js";
import { HELD } from "../src/client/part1.js";
import { HELD2, PART2, PASSED2 } from "../src/client/part2.js";
import { VOICE_LINES } from "../src/client/voice-lines.js";

const seconds = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

describe("the picture scenes shown as films", () => {
  for (const id of ["wake", "glow", "after", "sendoff", "offering", "meres", "holds"] as const) {
    it(`${id}: its clip is in the game, as long as the film says, its captions in order and inside it`, () => {
      const F = FILMS[id], file = `public/film/${F.src}.mp4`;
      expect(existsSync(file)).toBe(true);
      expect(Math.abs(seconds(file) - F.sec)).toBeLessThan(0.2);
      expect(F.sound).toBe(true);
      let last = 0;
      for (const l of F.lines as FilmLine[]) {
        expect(l.at).toBeGreaterThanOrEqual(last);
        expect(l.until).toBeGreaterThan(l.at);
        expect(l.until).toBeLessThanOrEqual(F.sec);
        last = l.until!;
      }
    });
  }

  it("Part 2's wake plays its film, and keeps its pictures for when it can't", () => {
    expect(HELD2["0"]!.film).toBe("wake");
    expect(HELD2["0"]!.pictures.length).toBeGreaterThan(0);
    expect(FILMS.wake.lines.map((l) => l.text)).toEqual(HELD2["0"]!.pictures.flatMap((p) => p.lines ?? []).map((l) => l.text));
  });

  it("the scene after the fight plays its film, with the pictures' own lines in their order, and keeps the pictures", () => {
    expect(HELD2["4e"]!.film).toBe("after");
    expect(HELD2["4e"]!.pictures.length).toBeGreaterThan(0);
    const said = HELD2["4e"]!.pictures.flatMap((p) => p.lines ?? []).map((l) => `${l.who[0]}|${l.text}`);
    expect(FILMS.after.lines.map((l) => `${l.who}|${l.text}`)).toEqual(said);
  });

  it("the walk goes straight into run 5: the road's pictures are passed over, and still there for when the road isn't walked", () => {
    const at = (id: string) => PART2.findIndex((p) => p.id === id);
    expect(PART2.slice(at("4w") + 1, at("5")).map((p) => p.id).filter((id) => !PASSED2.has(id))).toEqual([]);
    expect(HELD2["1-2d"]!.film).toBeUndefined();
    expect(HELD2["1-2d"]!.pictures.map((p) => p.slot)).toEqual(["part2-road-s1", "part2-road-s2", "part2-road-s3", "part2-road-s4"]);
  });

  for (const [name, at, id] of [["send-off", "8-9b", "sendoff"], ["Offering", "11", "offering"]] as const) {
    it(`Part 1's ${name} plays its film, with the pictures' own words in their order, and keeps the pictures`, () => {
      expect(HELD[at]!.film).toBe(id);
      expect(HELD[at]!.pictures.length).toBeGreaterThan(0);
      // A long line may be split over several captions, so the words are compared joined up by speaker.
      const words = (l: { who: string; text: string }[]) => l.reduce<string[]>((o, x) => (o.at(-1)?.startsWith(`${x.who}|`) ? [...o.slice(0, -1), `${o.at(-1)} ${x.text}`] : [...o, `${x.who}|${x.text}`]), []);
      const said = HELD[at]!.pictures.flatMap((p) => p.lines ?? []).map((l) => ({ who: l.who[0]!, text: l.text }));
      expect(words(FILMS[id].lines)).toEqual(words(said));
    });
  }

  it("Mabry's redone line plays from inside its joined file", () => {
    const at = VOICE_LINES["Mabry|The fire's steady this morning. And your Lumi. Such a light in that child."]!;
    const [file, range] = at.split("#t=");
    const end = Number(range!.split(",")[1]);
    expect(end).toBeLessThanOrEqual(seconds(`public/${file}`) + 0.01);
  });
});
