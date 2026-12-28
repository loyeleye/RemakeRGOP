// The dream's soft white edge (Ladi, 26 Dec: "the dream white fuzzy border where the shot itself looks a bit hazy"), drawn over
// its film so that it sits on the edge of whatever part of the picture this screen shows. Light at first and thicker as the
// dream goes on, then it closes over the picture into the white (the story thread's staging). Waking has none.

/** Seconds of the film (tools/dream-cut.py): the edge has thickened by `full`, closes from `close` to `white`, and goes at `gone`, on the last of the clip's own white. */
const AT = { full: 16, close: 25.4, white: 28.1, gone: 29.35 };
/** Where the white starts and where it is solid, out from the middle (0) to the edge (1); and how much of it lies over everything. */
const FAINT = { from: 0.72, solid: 1.24, veil: 0.04 };
const THICK = { from: 0.56, solid: 1.07, veil: 0.1 };
const SHUT = { from: -0.5, solid: -0.1, veil: 0.3 };
/** The clip's white, 0xfffaf0. */
const WHITE = [255, 250, 240] as const;
/** Pixels across. It is all blur, so the browser's own smoothing does the rest. */
const ACROSS = 112;

const ease = (x: number) => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));

/** The edge at a second of the film, or null once it is over. */
export function edgeAt(t: number) {
  if (t >= AT.gone) return null;
  const [a, b, k] = t < AT.close ? [FAINT, THICK, ease(t / AT.full)] : [THICK, SHUT, ease((t - AT.close) / (AT.white - AT.close))];
  const mix = (p: "from" | "solid" | "veil") => a[p] + (b[p] - a[p]) * k;
  return { from: mix("from"), solid: mix("solid"), veil: mix("veil") };
}

/** Slow cloud, about -1 to 1, that makes the edge uneven and keeps it moving. */
const cloud = (x: number, y: number, t: number) =>
  (Math.sin(x * 2.1 + t * 0.31 + Math.sin(y * 1.7 - t * 0.23) * 1.6) + Math.sin(y * 2.9 - t * 0.27 + Math.sin(x * 2.3 + t * 0.19) * 1.9) + Math.sin((x + y) * 4.7 + t * 0.41 + Math.sin((x - y) * 3.1) * 1.3) * 0.6) / 2.6;

/** Paints the edge at a second of the film into a W by H picture (RGBA) that is shown `wide` times as wide as it is tall. */
export function paintEdge(d: Uint8ClampedArray, W: number, H: number, wide: number, t: number) {
  const e = edgeAt(t);
  if (!e) return void d.fill(0);
  for (let j = 0, i = 0; j < H; j++) {
    const y = ((j + 0.5) / H) * 2 - 1;
    for (let k = 0; k < W; k++, i += 4) {
      const x = ((k + 0.5) / W) * 2 - 1;
      // A rounded frame, not an oval, so the middle of the picture stays clear.
      const r = Math.sqrt(Math.sqrt(x * x * x * x + y * y * y * y)) + cloud(x * Math.max(1, wide), y * Math.max(1, 1 / wide), t) * 0.09;
      d[i] = WHITE[0], d[i + 1] = WHITE[1], d[i + 2] = WHITE[2];
      d[i + 3] = 255 * (1 - (1 - ease((r - e.from) / (e.solid - e.from))) * (1 - e.veil));
    }
  }
}

/** Lays the edge over a film's video; it goes with the film. */
export function dreamEdge(v: HTMLVideoElement) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  if (!g) return;
  c.className = "film-edge";
  c.setAttribute("aria-hidden", "true");
  v.after(c);
  let at = -1, img: ImageData | null = null;
  const draw = () => {
    if (!c.isConnected) return;
    const t = v.currentTime;
    if (t >= AT.gone) return c.remove();
    requestAnimationFrame(draw);
    if (Math.abs(t - at) < 0.03) return;
    at = t;
    const wide = c.clientWidth / (c.clientHeight || 1) || 16 / 9, W = ACROSS, H = Math.max(8, Math.round(W / wide));
    if (c.width !== W || c.height !== H || !img) (c.width = W), (c.height = H), (img = g.createImageData(W, H));
    paintEdge(img.data, W, H, wide, t);
    g.putImageData(img, 0, 0);
  };
  draw();
}
