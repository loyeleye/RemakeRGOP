import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { opensOnPress, stepOf } from "../src/client/main-menu.js";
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

describe("the full game's main menu", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const menu = html.slice(html.indexOf('id="main-menu"'), html.indexOf('class="mark"'));

  it("moves with the arrows, round the ends, and leaves other keys alone", () => {
    expect(["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "a", "Enter"].map((k) => stepOf(k, 0))).toEqual([1, 1, 2, 2, 0, 0]);
    expect(stepOf("ArrowDown", 2)).toBe(0);
  });

  it("shows the picture on a finger's first tap and opens on the second; a mouse or the keys open at once", () => {
    expect(opensOnPress("touch", false)).toBe(false);
    expect(opensOnPress("touch", true)).toBe(true);
    expect(opensOnPress("mouse", false)).toBe(true);
    expect(opensOnPress("", false)).toBe(true);
  });

  it("has a picture for each choice, and none loads until the full game asks for it", () => {
    expect([...menu.matchAll(/id="hub-(\w+)"/g)].map((m) => m[1])).toEqual(["story", "mp", "shop"]);
    expect([...menu.matchAll(/data-scene="(\w+)"/g)].map((m) => m[1])).toEqual(["story", "mp", "shop"]);
    expect(menu).not.toMatch(/\ssrc=/);
  });

  it("doesn't give away how many arcs the story has", () => {
    expect(menu).not.toMatch(/\barcs?\b/i);
  });
});
