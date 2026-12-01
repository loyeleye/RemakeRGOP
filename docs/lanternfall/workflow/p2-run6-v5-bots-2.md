# Run 6 v5, bots pass 2 (gameplay thread, 1 Dec 2026, at build 42f84e2)

What changed since pass 1 (8bd7563): run 4's eye replaces the touch loss (RUN6.eye ticks 2, cone 45, range 1.5 plus
slack 6.5, aim 15, track 8, hold 5, sweep 15); Fen meets her halfway; lead 2, glove-on 2; the wait from her line to
its coming is 20 to 23 ticks (the build's count). Bots report; they don't tune. 40 seeds each, first round.

| Bot | Won | Losses |
| --- | --- | --- |
| Striker, pulls lights off the hide while it is in (guard 6, safe at 7 tiles) | 17/40 | caught by the eye 23 |
| Same, safe at 9.5 tiles | 24/40 | eye 13, hide 3 |
| Striker, no guarding at all | 32/40 | hide 8 |
| Clear the hide before it is in, then only strike | 40/40 | none |
| Clear first, every 2nd tick | 40/40 | none |
| Clear first, every 3rd tick | 29/40 | hide 11 |
| Clear first, every 4th tick | 29/40 | hide 11 |

It comes in at about tick 65 now (was about 100). Wins come at 93 to 146. Fire left at the win is about 12 banks in
every set, so the fire never runs low and "keep the fire fed" carries no weight in play.

Reading:
- The eye works as meant: every bot that pulled with the shard open within about 8 tiles of it was caught. The losses
  moved from touch to the eye.
- There is one clean answer: clear lights off the hide before it arrives, then stay covered and strike from behind.
  A quick player wins every time with it; a slow one loses when Fen's dropped light is the problem.
- Fen's dropped light is the run's real threat, and it exists in only about half the rounds (the build: 20 of 40).
  Without it the round is mostly a walk-up strike. Recommendation [D]: he always has one to drop (one lit in his hand
  at her turn if he has none), so the job the story wanted is always there.
- Open for Ladi, not tuned: whether the fire should ever run low here.

## Rerun at 409f54f (Fen always drops a light)
| Bot | Won | Losses |
| --- | --- | --- |
| Clear first | 38/40 | hide 2 |
| Clear first, every 2nd tick | 37/40 | hide 3 |
| Clear first, every 3rd tick | 21/40 | hide 19 |
| No guarding | 26/40 | hide 14 |
| Guard while it is in, safe at 7 tiles | 7/40 | eye 33 |

Now every round has the job at the hide. Exit A is the hard one for a slow player (1 of 20 every 3rd tick). Fire
left at the win is still about 11. Not tuned.

## Rerun at e4a9334 (its eye starts 6 tiles from its edge, catch still 8) [L 2:22 PM]
Same numbers as 409f54f in every set. These bots never open the shard in front of it (they stay covered until behind
it), so the earlier start never fires for them; a luring bot would be needed to measure the change. Not tuned.

## The leap, at 724676d (spin 5, tell 2, ticks 3, land 1.5) [L 2:35 PM]
Striker sets: unchanged from 409f54f (clear first 38/40). They stay covered until behind it, so it never turns after
him and never leaps. A new circling bot (bots/zz-juke.test.ts) keeps the shard open and runs round it toward its back:
at 4 tiles from its centre it wins 4/40 with the leap and 5/40 without; at 5.5 tiles, 0/40 either way. The eye's sweep
catches it first (0.1 leaps a round). So the bots can't reproduce Ladi's juke; the cheap answer to everything is
"stay covered until behind it", and covering also calls the leap off. Not tuned; a play question for Ladi.
