# Run 8 (the lamp line), bots pass 1 (gameplay thread, 2 Dec 2026, at builds e792d91 and 801440d)

Bot: the build's stand-in (covers at a thief's head turn, banks the lamp its planner picks), throttled to act every
k-th tick, 20 seeds a row, first round only (bots/zz-run8.test.ts). "All-lit" is the win at Zohra's with six lamps
lit at once; "at the glass" is the night ending with 4 or more lit.

| Dials | Every 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| Build's (need 3, burn 100, glass 300) | 20/20, all at the glass, never six lit | 15/20 (theft 3, warmth 2) | 10/20 (night 5, theft 4, warmth 1) |
| need 2 | 12/20 (1 all-lit) | 10/20 | 12/20 |
| need 2, burn 150 | 14/20 (14 all-lit) | 17/20 | 9/20 |
| need 2, burn 200 | 19/20 (12 all-lit, from tick 279) | 18/20 | 15/20 (theft 5) |
| burn 200 | 20/20, never six lit | 17/20 | 12/20 |
| need 2, burn 200, glass 260 | 19/20 (11 all-lit, from tick 240) | 17/20 | 13/20 (theft 7) |

- At the build's numbers six lamps can never be lit at once (the build's point 1: three banks take 55 to 60 ticks a
  lamp against a burn of 100). The stand-in wins only by priming every lamp one short and lighting them at the end:
  a bot trick, and the run's real end at Zohra's door is never reached.
- Pick [D]: need 2, burn 200, glass 260. A quick player can light the whole line and reach Zohra's; a slower one
  survives the night with 4 or 5; the slowest loses about a third, mostly to thieves, which is the lesson.
- The glass counting through the knockdown doesn't matter: a theft resets the round anyway.
