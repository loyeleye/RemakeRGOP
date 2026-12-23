# First flashback audio (gameplay thread, 30 Nov 2026)

The shared project folder lost writes on 30 Nov, so this folder is the durable copy.

- Voices: `public/voice/p2/f1/` (bank to "Turn the glass.") and `public/voice/p2/f1b/` (scores to "Here!"),
  46 clips for story list section 0, keyed in `../part2-flashback-voice-manifest.json`.
  Sogni copies of Gemini references, 0 Spark, made 30 Nov 2026. All DRAFT wording except "Here!".
- Sounds: `public/music/p2-fb-sfx.pack.json`, 12 ElevenLabs sound effects, cue sheet in
  `../part2-flashback-sfx.md`. Prompts and times in `sfx-gen.log` (script `sfx-gen.py`).
  2,610 credits; Ladi chose "All 12, about 2,400 credits" on the card, 30 Nov 11:29 AM PT.
- Reels: `p2-fb-voice-reel.mp3` (all 46 lines in story order) and `p2-fb-sfx-reel.mp3` (the 12 picks, beds cut to 6 s).

## Voices (all placeholders, mine, not Ladi's casting)
| Speaker | Voice |
|---|---|
| The girl (Hesta at 16) | Zephyr, an unpicked Nell tryout. Not adult Hesta's Gacrux, so she is not recognised before "Hesta." |
| The sister | Kore, an unpicked Mabry tryout |
| The friend | Despina, an unpicked Tilda tryout (a child's reading), raised 2 semitones; recast 30 Nov after Ladi heard Solenne in the first pick. Never grown Solenne's voice (Ladi's casting guard, 1 Dec) |
| Trainee (Brin) | Puck, an unpicked Fen tryout |
| Trainee Four (Odile) | Leda, an unpicked Lumi tryout |
| A third friend | Iapetus, an unpicked Rook tryout, raised 2 semitones |
| A woman in the crowd | Pulcherrima, an unpicked Maudie tryout |
| An elder of Dawn, First elder | Enceladus, an unpicked ferryman tryout, lowered 1 |
| Second elder | Erinome, an unpicked grandmother tryout |
| An examiner | Schedar, an unpicked fixer tryout (kept apart from the officer) |
| The officer | Orus, an unpicked Garrick tryout, lowered 1 |

All 46 levelled to about -18 dBFS speech RMS. Speech-check near-misses kept: "soaked" heard as "soaped",
"You'll wave." heard as "your wave", "Dawn" heard as "Don", "Glass is out" heard as "Glasses out".
Emotional lines (♥ in the story list) can move to Gemini only with Ladi's yes per line.

## Music recut for the revamped timing (30 Nov 2026, about 12:20 PM PT)
Both from Ladi's Mureka take Humming (11) (n11.wav, 189.6 s), loudness about -20 LUFS.
- `p2-fb-a.mp3`, 127.4 s: 0:00 to 1:16.56, then a beat-aligned 1 s crossfade back to 0:27.14 (bars match by
  chroma; a listening check called the splice seamless), on to 1:18, faded out over the last 2 s. Covers f1 to the trial at about 125 s with no loop.
- `p2-fb-b.mp3`, 46.3 s: from 1:43.67 of the take (recut for the build's corrected times). Quiet under F6, rises about 8.35 s in (F7 fades in 7.7 to 9.1),
  fullest under F8, and its 39.95 s point (a strong beat just before the music falls away) is "Here!", where it cuts dead.
- `p2-fb-trial.mp3` is unchanged.
