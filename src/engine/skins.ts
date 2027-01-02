// Player skins: looks a lamplighter can wear in multiplayer and practice in place of the guild robe.
// A skin is looks only. Whatever it is, the body carries the guild's own staff, and part of its cloth is dyed in the
// guild's colour, so that sides are still told apart at a glance.
//
// To add one: a row here, its model in public/models and its lobby pictures (npx tsx tools/skin-sprites.ts <id>).
// The model is rigged as the story's cast is. Besides the cast's clips it has one of each that carries a staff
// (HELD_CLIPS), where the "prop_R" bone is the staff's: its place in the hand, its y axis the way the staff points.
// The cloth to dye is marked in its texture's alpha: half there, full everywhere else (the model itself draws opaque).

export interface SkinDef {
  id: string;
  name: string;
  /** Its model (public/models/<model>.glb), one of the cast's. */
  model: string;
  /** What earns it: a key that the page marks as done (client/skins.ts, `earn`). */
  from: string;
}

/** What a player can earn on the way through the story. The open walk's is the carved stone, kept after its last fight. */
export const EARNED = { openWalk: "open-walk" } as const;

export const SKINS: readonly SkinDef[] = [
  { id: "lamp-hand", name: "Lamp hand", model: "crew-lamp", from: EARNED.openWalk },
];

/** The skin by its id, or undefined for the guild robe and for anything this build doesn't know. */
export function skinById(id: unknown): SkinDef | undefined {
  return typeof id === "string" ? SKINS.find((s) => s.id === id) : undefined;
}

/** The clips a skin plays in a round, by the name a guild's model has for each. In a skin's model the name starts with "held-". */
export const HELD_CLIPS = ["idle", "walk", "run", "pull", "push", "hurt", "celebrate"] as const;
