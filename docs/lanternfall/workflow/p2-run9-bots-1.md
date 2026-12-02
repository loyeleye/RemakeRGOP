# Run 9 (the shuttered lantern), bots pass 1 (gameplay thread, 2 Dec 2026, at build 697cb69)

Bot: the build's stand-in, throttled to act every k-th tick, 40 seeds, first round (bots/zz-run9.test.ts).
Build's numbers: glass 270, need 10, nightshades count 4, reach 12.

| Set | Every 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| Build's | 39/40, 55 to 60 left | 19/40 (warmth 21) | 0/40 (warmth) | 0/40 |
| Glass 240 | 39/40, 25 to 30 left | 0/40 (bell 19, warmth 21) | 0/40 | 0/40 |
| Nightshades 3 | 39/40 | 26/40 | 0/40 | 0/40 |
| Nightshades 2 | 40/40, 63 to 66 left | 40/40, 26 to 30 left | 0/40 (warmth 22, bell 18) | 0/40 (bell) |
| Reach 8 | 38/40 | 22/40 | 0/40 | 0/40 |
| Nightshades 3, reach 8 | 40/40 | 28/40 | 0/40 | 0/40 |

- Almost every loss is warmth, early (after 2 banks): dark at an alley mouth, two marks go fast (the build's point 3).
- The every-3rd-tick bot can't finish 10 lights before the bell even with 2 nightshades: the glass is the wall for a
  slow player, not the nightshades.
- Pick [D]: nightshades 3, the rest as built. Quick wins easily, every-2nd-tick about two in three. It is Part 2's last
  run, and Ladi's steer is unsafe, not easy; whether a slow player should get through is Ladi's call from play.
- Keep beam.feet 1 and beam.pull 2 (the build's points 2 and 5).
- Asked the build for a turn-on-the-spot control and a wider phone view (point 4): the beam is the run's verb.
- Build 59174cb (preview v153): nightshades 3, turning on the spot (A/D/E, Shift plus an arrow, a tap beside him, a
  flick on touch) and an 18-tile phone view. Rerun: every 1st 39/40 (57 to 63 left), 2nd 26/40, 3rd and 4th 0/40, as
  predicted. Left for Ladi's play.
