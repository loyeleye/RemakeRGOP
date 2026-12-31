import { beforeEach, expect, it, vi } from "vitest";
import { showFace } from "../src/client/face-img.js";

/** An <img> as the browser has it: a new src is not here until `arrive`. */
class Img {
  hidden = false;
  complete = false;
  naturalWidth = 0;
  decoding = "";
  style = { visibility: "" };
  onload: (() => void) | null = null;
  private s: string | null = null;
  set src(v: string) { this.s = v; this.complete = false; }
  get src() { return this.s ?? ""; }
  getAttribute() { return this.s; }
  arrive() { this.complete = true; this.naturalWidth = 512; this.onload?.(); }
}
let img: Img;
const show = (src: string) => showFace(img as unknown as HTMLImageElement, src);
beforeEach(() => (vi.stubGlobal("Image", Img), (img = new Img())));

it("never shows the last speaker's face while the next one loads", () => {
  show("faces/a.webp");
  img.arrive();
  expect(img.style.visibility).toBe("");
  show("faces/b.webp");
  expect(img.style.visibility).toBe("hidden");
  img.arrive();
  expect(img.style.visibility).toBe("");
});

it("keeps the same speaker's face up, and hides the picture for a speaker without one", () => {
  show("faces/a.webp");
  img.arrive();
  show("faces/a.webp");
  expect([img.hidden, img.style.visibility]).toEqual([false, ""]);
  show("");
  expect(img.hidden).toBe(true);
});
