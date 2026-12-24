import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isFullGame, keptQuery, wantsTools } from "../src/client/menus.js";

describe("home menu links", () => {
  it("opens the full game at /full, /full/ or with ?full, and multiplayer only otherwise", () => {
    expect(isFullGame({ pathname: "/full", search: "" })).toBe(true);
    expect(isFullGame({ pathname: "/full/", search: "" })).toBe(true);
    expect(isFullGame({ pathname: "/", search: "?full" })).toBe(true);
    expect(isFullGame({ pathname: "/index.html", search: "?room=ABCD&full=1" })).toBe(true);
    expect(isFullGame({ pathname: "/", search: "" })).toBe(false);
    expect(isFullGame({ pathname: "/", search: "?room=ABCD" })).toBe(false);
    expect(isFullGame({ pathname: "/fuller", search: "" })).toBe(false);
  });

  it("shows the testing tools only with ?debug, and keeps ?full and ?debug in the address after a game", () => {
    expect(wantsTools("")).toBe(false);
    expect(wantsTools("?full")).toBe(false);
    expect(wantsTools("?full&debug")).toBe(true);
    expect(keptQuery("")).toBe("");
    expect(keptQuery("?full&part2=5")).toBe("?full");
    expect(keptQuery("?debug=1&full&room=ABCD")).toBe("?full&debug");
  });

  it("has nothing in Story Mode but the two parts and Back, without the testing tools", () => {
    const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    const story = [...html.matchAll(/<(\w+)([^>]*data-v="[^"]*\bstory\b[^"]*"[^>]*)>/g)].map((m) => m[0]).filter((t) => !t.includes("data-tools"));
    expect(story).toHaveLength(3);
    expect(story.filter((t) => t.includes("chain-row"))).toHaveLength(2);
    expect(story.some((t) => t.includes("hub-back"))).toBe(true);
  });
});
