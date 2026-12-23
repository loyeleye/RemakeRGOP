// The blowholes' three sounds, made in code (so there is no recording and no licence): the rumble that builds under a
// vent, the blast that throws whatever is on it, and the thump and scatter of grit where it sets them down.

export type BlowSound = "rumble" | "blast" | "land";

/** Each sound's samples at `rate`, from -1 to 1. `warn` is how long the rumble has to build, in seconds. */
export function blowSamples(name: BlowSound, rate: number, warn: number): Float32Array<ArrayBuffer> {
  const len = name === "rumble" ? warn + 0.08 : name === "blast" ? 1.4 : 0.6;
  const out = new Float32Array(Math.round(len * rate));
  let seed = 7, low = 0, mid = 0, phase = 0;
  const noise = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824) - 1;
  /** How far a one-pole low-pass at `hz` moves each sample. */
  const pole = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, n = noise();
    if (name === "rumble") {
      // Stones grinding: low noise shaken faster and faster, over a hum that climbs. It breaks off as the vent goes.
      const k = Math.min(1, t / warn);
      low += (n - low) * pole(110 + 190 * k);
      phase += (38 + 26 * k) / rate;
      const shake = 0.6 + 0.4 * Math.sin(2 * Math.PI * (7 * t + 4 * t * k));
      out[i] = (low * 3.2 * shake + 0.3 * Math.sin(2 * Math.PI * phase)) * (0.15 + 0.85 * k * k) * Math.min(1, (len - t) / 0.08);
    } else if (name === "blast") {
      // A thump that drops in pitch, and a rush of steam that dulls as it dies.
      low += (n - low) * pole(300 + 3800 * Math.exp(-t * 4));
      phase += (40 + 70 * Math.exp(-t * 14)) / rate;
      out[i] = (low * 1.5 * Math.exp(-t * 3.2) + 0.8 * Math.sin(2 * Math.PI * phase) * Math.exp(-t * 5)) * Math.min(1, t / 0.004) * Math.min(1, (len - t) / 0.1);
    } else {
      // Boots down, then grit.
      low += (n - low) * pole(2600);
      mid += (low - mid) * pole(500);
      phase += (55 + 60 * Math.exp(-t * 30)) / rate;
      out[i] = (0.8 * Math.sin(2 * Math.PI * phase) * Math.exp(-t * 16) + (low - mid) * 0.9 * Math.exp(-t * 9)) * Math.min(1, t / 0.003) * Math.min(1, (len - t) / 0.05);
    }
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] = (out[i]! / peak) * 0.9;
  return out;
}
