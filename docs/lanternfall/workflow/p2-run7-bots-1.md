# Run 7 (the Fixer's job), bots pass 1 (gameplay thread, 2 Dec 2026, at build 4f0757d)

Bot: the build's stand-in, throttled to act every k-th tick, 40 seeds (bots/zz-run7.test.ts). "Left" is glass left
on a first-round win (of the glass).

| Set | Every 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| Build's defaults (glass 260, 14 lights) | won, 112 left | won, 81 | won, 46 | won, 5 |
| Glass 220 | won, 72 left | won, 41 | won, 6 | lost (curfew) |
| 10 lights | won, 1 left | lost | lost | lost |

- Every seed plays the same: min and max glass left are equal in every set. The seed changes nothing the bot meets.
- No bot ever lost warmth to a nightshade; the only loss is the curfew.
- Pick [D]: glass 220, so a quick player has about a third of the glass left and a slow one barely makes it (Ladi's
  steer: unsafe, not overtuned to easy). Lights stay 14: 10 is a cliff.
- Asked the build: make the seed vary something (which spots hold lights, or where the nightshades stand), and check
  why the nightshades never reach him.
- Build 7a06c42 (preview v144): glass 220. The seed moves only the nightshades; the lights' 14 spots and the cart are
  fixed, so a deterministic bot plays every seed the same. Kept as is [D]: a placed street is fine for a first city
  night. Nightshades take hold only when he is dark, and the stand-in never covers: as v3 says ("His own pool keeps
  the nightshades off him; the race is the gate"), so that is the design, and covering's reason arrives in run 8.
