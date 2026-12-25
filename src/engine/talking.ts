// The talking face panels' data (public/faces/talk/talk.json, made by tools/talking-faces.py), and which of the drawn mouths
// to show at a moment of a line.

export interface TalkLine {
  face: string;
  /** Two digits a frame: how open (0 to 9) and how wide (0 to 8, 4 as drawn). */
  track: string;
}
export interface Talk {
  fps: number;
  /** How many openings and widths each face's mouth is drawn at. */
  levels: number;
  widths: number;
  /** Each face's panel size, and the place and size of its mouth patch. */
  faces: Record<string, { w: number; h: number; x: number; y: number; bw: number; bh: number }>;
  /** By `who|text`. */
  lines: Record<string, TalkLine>;
}

/** A mouth: how open and how wide, as places among the drawn ones (fractions fall between two). */
export interface Mouth {
  open: number;
  wide: number;
}

export function loadedTalk(j: Talk): Talk {
  if (!(j.fps > 0 && j.levels > 1 && j.widths > 1 && j.faces && j.lines)) throw new Error("talk.json");
  return j;
}

/** The mouth this far into the line's voice (s): between two frames of its track, closed before and after it. */
export function mouthAt(t: Pick<Talk, "fps" | "levels" | "widths">, l: TalkLine, sec: number): Mouth {
  const n = l.track.length / 2, at = sec * t.fps, i = Math.floor(at), k = at - i;
  const open = (f: number) => (f < 0 || f >= n ? 0 : Number(l.track[f * 2]) / 9), wide = (f: number) => (f < 0 || f >= n ? 0.5 : Number(l.track[f * 2 + 1]) / 8);
  return { open: (open(i) * (1 - k) + open(i + 1) * k) * (t.levels - 1), wide: (wide(i) * (1 - k) + wide(i + 1) * k) * (t.widths - 1) };
}

/** The drawn mouths that make this one, laid over each other in order: the four nearest, each let through by its share. */
export function patches(t: Pick<Talk, "levels" | "widths">, m: Mouth): { open: number; wide: number; alpha: number }[] {
  const o0 = Math.min(Math.floor(m.open), t.levels - 1), w0 = Math.min(Math.floor(m.wide), t.widths - 1);
  const o1 = Math.min(o0 + 1, t.levels - 1), w1 = Math.min(w0 + 1, t.widths - 1), o = m.open - o0, w = m.wide - w0;
  return [
    { open: o0, wide: w0, alpha: 1 },
    { open: o0, wide: w1, alpha: w },
    { open: o1, wide: w0, alpha: (o * (1 - w)) / (1 - o * w) },
    { open: o1, wide: w1, alpha: o * w },
  ].filter((p) => p.alpha > 0.004);
}
