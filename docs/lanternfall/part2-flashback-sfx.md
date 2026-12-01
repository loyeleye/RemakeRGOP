# First flashback sounds (ElevenLabs, made 30 Nov 2026)

Ladi said yes to all 12 on the card (30 Nov, 11:29 AM PT). Made 30 Nov 2026 between about 19:31 and
19:45 UTC on the paid Starter plan, model eleven_text_to_sound_v2 (released), 27 generations,
2,610 credits by the API's cost header (24 first takes plus remakes of glass-turn and bank-bed).
Every prompt and time is in gen.log. Picks were made by measurement and a Gemini listening check
(desc.log), not by ear. Ladi's ear decides; alternates are in alt/.

One pack for the build: `p2-fb-sfx.pack.json` (name to base64 mp3, same shape as the earlier packs).
Reel of the picks (beds cut to 6 s): `previews/p2-fb-sfx-reel.mp3`.

| Name | Still | Kind | Secs | Pick | Note |
|---|---|---|---|---|---|
| p2-fb-splash | F1a into F1b, on the jump | one-shot | 3.0 | a | whoosh, splash, spray |
| p2-fb-bank-cheer | F1b, right after the splash | one-shot | 6.0 | a | teens whooping, no words |
| p2-fb-bank-bed | F2 | loop | 15 | c (remake) | water lapping at stones; birds weak |
| p2-fb-lamps-bed | F3 | loop | 15 | a | crickets, snips, faint wick crackle |
| p2-fb-edge-bed | F5 | loop | 15 | a | strong wind and cloth; the crowd is buried |
| p2-fb-collar | F4, on "Hold still." | one-shot | 2.45 | a | fabric rustle |
| p2-fb-hall-crowd | F5b | loop | 15 | b | crowd walla outside the hall |
| p2-fb-hall-hush | F5c | loop | 12 | a | quiet hall, a cough, shuffles |
| p2-fb-glass-turn | F5c, on "Turn the glass." | one-shot | 3.0 | c (remake) | knock, then sand pouring |
| p2-fb-hall-cheer | scores, on "First" | one-shot | 6.0 | a | echoing cheers and applause |
| p2-fb-night-bed | F7 | loop | 12 | b | packing, a strap, soft wind |
| p2-fb-muster-bed | F8 to F9, cut dead on "Here!" | loop | 15 | b | dawn wind and birds; crowd faint |

Levels: one-shots at about -18 LUFS, beds at about -26 LUFS, all mono 44.1 kHz. The beds were made
as loops (ElevenLabs loop mode), and their end and start samples match closely, but mp3 adds a short
gap at the edges, so loop them with a 0.1 s crossfade or play them once over a still (each is
12 to 15 s). Suggested: beds at about a third of the music's level, ducking with the music under lines.
SFX ship only inside the game pack.

Added 1 Dec 2026 (no new generation, no credits): `p2-fb-hall-crowd-behind`, the same hall-crowd take
low-passed (about 550 to 900 Hz) and about 4 dB quieter than the other beds (about -30 LUFS), so it reads as
the crowd inside the hall heard through its walls. For the new F5b, which shows only five people outside.
