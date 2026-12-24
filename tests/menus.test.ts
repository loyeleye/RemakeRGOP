import { describe, expect, it } from "vitest";
import { isFullGame } from "../src/client/menus.js";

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
});
