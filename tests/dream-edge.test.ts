import { describe, expect, it } from "vitest";
import { edgeAt, paintEdge } from "../src/client/dream-edge.js";

/** How white the middle, the middle of each side, and the corners are, 0 to 1, at a second of the dream. */
const look = (t: number, wide = 16 / 9) => {
  const W = 64, H = Math.round(W / wide), d = new Uint8ClampedArray(W * H * 4);
  paintEdge(d, W, H, wide, t);
  const a = (x: number, y: number) => d[(y * W + x) * 4 + 3]! / 255;
  return { middle: a(W / 2, H >> 1), corner: Math.min(a(0, 0), a(W - 1, 0), a(0, H - 1), a(W - 1, H - 1)), least: Math.min(...Array.from({ length: W * H }, (_, i) => d[i * 4 + 3]!)) / 255 };
};

describe("the dream's white edge", () => {
  it("lies round every dream shot, on wide and tall screens, and leaves the middle clear", () => {
    for (const wide of [16 / 9, 4 / 3, 844 / 390])
      for (let t = 0; t < 25; t++) expect(look(t, wide).middle).toBeLessThan(0.12), expect(look(t, wide).corner).toBeGreaterThan(0.5);
  });
  it("thickens as the dream goes on", () => {
    expect(edgeAt(16)!.from).toBeLessThan(edgeAt(8)!.from);
    expect(edgeAt(8)!.from).toBeLessThan(edgeAt(0)!.from);
  });
  it("has closed over the whole picture before the cut to Lumi, and is gone when the film shows Lumi awake", () => {
    expect(look(28.2).least).toBe(1);
    expect(look(29.3).least).toBe(1);
    expect(edgeAt(29.4)).toBeNull();
  });
});
