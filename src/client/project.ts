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
