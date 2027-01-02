// Player skins: looks a lamplighter can wear in multiplayer and practice in place of the guild robe.
// A skin is looks only. Whatever it is, the body carries the guild's own staff, and its cloth of `dye`'s hue is
// dyed in the guild's colour, so that sides are still told apart at a glance.
//
// To add one: a row here, its model in public/models (rigged like the story's cast: idle, walk, run, pull, push, with a
// "hand_R" bone), and its lobby pictures (npx tsx tools/skin-sprites.ts <id>).

export interface SkinDef {
  id: string;
  name: string;
  /** Its model (public/models/<model>.glb), one of the cast's. */
  model: string;
  /** What earns it: a key that the page marks as done (client/skins.ts, `earn`). */
  from: string;
  /** The cloth that takes the guild's colour: hues from `hue[0]` to `hue[1]` (degrees, may wrap past 360), at least `sat` saturated. */
  dye: { hue: readonly [number, number]; sat: number };
}

/** What a player can earn on the way through the story. The open walk's is the carved stone, kept after its last fight. */
export const EARNED = { openWalk: "open-walk" } as const;

export const SKINS: readonly SkinDef[] = [
  { id: "lamp-hand", name: "Lamp hand", model: "crew-lamp", from: EARNED.openWalk, dye: { hue: [262, 330], sat: 0.1 } },
];

/** The skin by its id, or undefined for the guild robe and for anything this build doesn't know. */
export function skinById(id: unknown): SkinDef | undefined {
  return typeof id === "string" ? SKINS.find((s) => s.id === id) : undefined;
}

/** Is this hue (degrees) and saturation part of the cloth a skin dyes? */
export function dyed(d: SkinDef["dye"], h: number, s: number): boolean {
  const [a, b] = d.hue;
  return s >= d.sat && (a <= b ? h >= a && h <= b : h >= a || h <= b);
}
