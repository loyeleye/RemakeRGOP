// Clip space to screen pixels, without three.js or the DOM, so it can be tested on its own.

/**
 * Where a clip-space point (x, y, w: what the camera's matrices make of a spot) falls on a screen `sw` by `sh`
 * pixels. A spot behind the camera (w at or below zero) has no place on the screen: the usual divide by w would
 * mirror it back into view. It is sent far off the screen instead, on the side it really lies, so a shape with a
 * corner back there still leaves by the right edge.
 */
export function clipToScreen(x: number, y: number, w: number, sw: number, sh: number): { x: number; y: number } {
  let nx: number, ny: number;
  if (w > 1e-4) {
    nx = x / w;
    ny = y / w;
  } else {
    const k = 60 / Math.max(1e-6, Math.hypot(x, y));
    nx = x * k;
    ny = y * k;
  }
  return { x: ((nx + 1) / 2) * sw, y: ((1 - ny) / 2) * sh };
}

/**
 * Where to point the play camera so that a box on the ground fills the screen inside a margin, whole. `fov` and
 * `pitch` are the camera's, in radians. The view is tilted, so the box's near side draws bigger than its far side:
 * both are allowed for. Gives the tile to look at and the scale (pixels per tile there).
 */
export function frameBox(
  box: { x0: number; y0: number; x1: number; y1: number },
  view: { w: number; h: number; fov: number; pitch: number },
  margin: { top: number; bottom: number; side: number },
): { cx: number; cy: number; scale: number } {
  const f = view.h / (2 * Math.tan(view.fov / 2)), sin = Math.sin(view.pitch), cos = Math.cos(view.pitch);
  // How far down the ground (in camera distances, from the tile looked at) a line `y` pixels below the screen's middle lies.
  const down = (y: number) => y / (f * sin + y * cos);
  const far = down(margin.top - view.h / 2), near = down(view.h / 2 - margin.bottom), mid = (far + near) / 2;
  const deep = box.y1 - box.y0, half = (box.x1 - box.x0) / 2;
  // Far enough back for its depth, and for its near side, the widest on the screen.
  const d = Math.max(deep / (near - far), ((half * f) / (view.w / 2 - margin.side) + (cos * deep) / 2) / (1 - cos * mid));
  return { cx: (box.x0 + box.x1) / 2, cy: (box.y0 + box.y1) / 2 - d * mid, scale: f / d };
}
