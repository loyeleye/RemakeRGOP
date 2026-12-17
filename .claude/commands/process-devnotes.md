---
description: Fix the bugs Ladi noted in-game with F1 (new notes in .devnotes/), one commit per fix
---

Process Ladi's in-game bug notes. $ARGUMENTS

Notes land in one of two places:

- **The private Lanternfall dev artifact** (built with `npm run build:dev-artifact`; slug
  `dddb6457-41f8-416b-adac-aa232c6fa57e`, https://claude.ai/artifact/UPxdjBxPcywL2B1WkgdgDT). Read
  them with the artifact db tools on that slug: `db_query` collection `devnotes` where
  `status == "new"`, and `db_get devnoteShots/<name>` for the screenshot (a JPEG data URL in
  `jpeg`; decode it to a file to look at it). Update a note with `db_write` on `devnotes/<name>`.
- **`.devnotes/`** in a local clone where `npm run dev` was played (gitignored): `<name>.json`, and
  `<name>.png` beside it.

1. List the notes whose `status` is `"new"`, oldest first. If there are none, say so and stop.
2. For each note, one at a time:
   - Read the note and look at the screenshot it names (`screenshot`; it can be null).
     The note is Ladi's words, typed or spoken (speech-to-text can mishear game words: read it
     against the state). The state, saved when F1 was pressed, is the main record; the picture
     shows what was on screen, minus the HUD (scores, buttons), whose text is in `game.hud`.
   - Use the state to place the moment: `game.room.shrine` (map) and `teams`, `game.you` (tile
     position, mode, guild), `game.players` and `game.wisps`, `game.recentTicks` (the last ~12 s
     of snapshots, to see how things moved), `game.camera` and `game.hud` (what was on screen),
     `game.botLog`, `recentErrors`, and
     `git.commit` / `clientCommit` (the code it was running; if HEAD has moved on, check whether the
     bug is already gone).
   - In a practice round `game.engine` is the whole in-page Room, engine included (`game.engine.game`:
     every wisp's grip and target, queued commands, gates, moss, and `rng.s`, the RNG's state).
     When the bug is in the rules, rebuild it in a Vitest test: make a `Game` on that shrine,
     copy the saved fields onto it, tick it, and check what goes wrong. Keep that test with the fix.
   - Find the code that causes it and fix it. Keep the change to that one bug.
   - Run `npm run typecheck` and `npm test`.
   - Commit just that fix. Message: a short summary line, a blank line, then `Bug note: <note>`
     quoted exactly and `Devnote: <file name>`.
   - Update the note (the JSON file, or the db document): `status` to `"processed"`, and `fix` to
     `{ "summary": "<what changed and why, one or two sentences>", "commit": "<short hash>", "at": "<ISO time>" }`.
     If you can't reproduce it or need Ladi's call, set `status` to `"needs-ladi"` and put the
     question in `fix.summary` instead, with no commit.
3. Never commit anything inside `.devnotes/` or the notes themselves. Never mark a note processed without a fix or a
   `needs-ladi` question.
4. Finish with a short list: each note, what you did, and its commit, so a bad fix can be undone
   with one `git revert <hash>`.
