# Part 2, Solenne's entrance: footsteps and the hush (gameplay thread, 2 Dec 2026, DRAFT)

The entrance prototypes (gate.on 5, 1, 3, 2) need footsteps: the yard's noise thins until one thing is left,
footsteps at a walk (story thread's mocks, shared start). Made in Web Audio, no file, no spend. Ladi hasn't heard it,
so the gains are guesses.

## Cue
- One footfall each time her tile changes, while the version runs and until the "her" picture.
- Soft, dry: a 60 ms noise burst low-passed near 900 Hz, with a faint low body. Left and right feet alternate a
  few cents apart. Panned by her x on the board.
- When she first shows, the scene's tune and the yard's loops drop to a third over 1.2 s and stay down until the
  "her" picture. Then they come back over 0.6 s.

## Code for the build (sound.ts, beside `slipKnock`)
```ts
/** Solenne's entrance: one soft, dry footfall (gameplay thread, 2 Dec). `left` alternates the foot. */
export const STEP = { gain: 0.07, freq: 900, body: 0.03, cents: 4 };
export function footfall(left: boolean, pan = 0) {
  const f = STEP.freq * Math.pow(2, ((left ? -1 : 1) * STEP.cents) / 1200);
  noise(STEP.gain, "lowpass", f, 0.06, pan);
  thump(STEP.body, pan);
}
```

## The hook (part2-sfx.ts, in `run2Sfx`, after `run2.last = r` and `if (!p) return;`)
```ts
  // Solenne's entrance prototypes: a footfall a tile, the yard ducked under them until "her".
  if (e?.her && e.proto) {
    const was = pe?.her;
    if (!was) sceneDuckTo(1 / 3, e.herSec ?? 12);
    else if (was.x !== e.her.x || was.y !== e.her.y) footfall((step = !step), Math.max(-0.6, Math.min(0.6, e.her.x / 16)));
  }
```
with `let step = false;` at module level, and `footfall` imported from `./sound.js`.

`e.proto` (gate.on is 1 to 5) and `e.herSec` (seconds until the "her" picture) are names I've made up for what
the view needs. Use whatever the view already has. If `sceneDuckTo` can't hold until a set moment, duck for 12 s
and let "her" end it. The yard's loops (the fire, the hush) go down by the same share.
