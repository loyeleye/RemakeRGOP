---
description: Fix the bugs Ladi noted in-game with F1 (new notes in .devnotes/), one commit per fix
---

Process the F1 bug notes in `.devnotes/` (they are gitignored, so they exist only in the clone where
`npm run dev` was played). $ARGUMENTS

1. List `.devnotes/*.json` and keep the ones whose `status` is `"new"`, oldest first. If there are
   none, say so and stop.
2. For each note, one at a time:
   - Read the JSON. The note is Ladi's words; there is no screenshot, so rebuild the moment from
     the state, saved when F1 was pressed.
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
   - Update the note's JSON: `status` to `"processed"`, and `fix` to
     `{ "summary": "<what changed and why, one or two sentences>", "commit": "<short hash>", "at": "<ISO time>" }`.
     If you can't reproduce it or need Ladi's call, set `status` to `"needs-ladi"` and put the
     question in `fix.summary` instead, with no commit.
3. Never commit anything inside `.devnotes/`. Never mark a note processed without a fix or a
   `needs-ladi` question.
4. Finish with a short list: each note, what you did, and its commit, so a bad fix can be undone
   with one `git revert <hash>`.
