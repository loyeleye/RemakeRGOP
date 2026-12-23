# The wary first-night loop (gameplay thread, 30 Nov 2026)

Ladi's two Mureka renders ("Night One Crew", "Night One Crew (1)") were flagged, not used: neither copies
yard tune A (melody match 0.66 and 0.67, the same as unrelated music), but both carry a lyrical fiddle
melody and read as sad rather than wary. The story thread agreed. Their quietest stretch (1:04 to 1:34)
still had the melody.

Ladi chose "ElevenLabs, about 1,800 credits" on the card (30 Nov, 1:00 PM PT). Made 30 Nov 2026 at about
21:00 to 21:01 UTC on Ladi's paid Starter plan with ElevenLabs Music (music_v1, released, instrumental), two
60 s takes from one prompt (music.py). The API sent no cost header; ElevenLabs' rate of about 900 credits a
minute puts it near 1,800.

- Pick: take a (`wary-a.mp3`): even level, low drones and sparse unresolved fiddle and squeezebox, no tune.
  Take b starts near silence and swells, and leans sad.
- `public/music/p2-night1-wary.mp3`: take a, 0 to 57 s folded into a 54.0 s loop (3 s equal-power crossfade of
  the end into the start), about -22 LUFS. A listening check rated the loop seam 1 of 10 (seamless). mp3 adds
  a short gap at the file edges, so loop it with a short crossfade or trim the encoder padding.
- Picked by measurement and a machine listening check; Ladi's ear decides. Never use it as a reference on
  another service (ElevenLabs' terms).

## The lamp hand's squeezebox snippet (30 Nov 2026)
Ladi chose "Yes, about 150 credits" on the card (1:10 PM PT). Story thread's draft: on night one the lamp hand,
squeezebox on her knee, plays a few aimless bars and stops when she sees him looking; it plays on the second tap
on her (her FINAL tap line stays on the first). Three 5 s ElevenLabs sound effects (eleven_text_to_sound_v2),
made 30 Nov 2026 about 21:11 UTC on the paid Starter plan, 150 credits (squeeze-gen.log).
- `public/music/p2-sfx-lamphand-squeeze.mp3`: take a, about 4.5 s, two wandering chords and one left unresolved,
  then the bellows stop. No tune. About -20 LUFS.
- `lamphand-squeeze-alt-b.mp3`: take b, a short rising run that ends on a held note. Take c (a single drone breath) dropped.
