---
description: Fix the bugs Ladi noted in-game with F1 (new notes in .devnotes/), one commit per fix
---

Process the F1 bug notes in `.devnotes/` (they are gitignored, so they exist only in the clone where
`npm run dev` was played). $ARGUMENTS

1. List `.devnotes/*.json` and keep the ones whose `status` is `"new"`, oldest first. If there are
   none, say so and stop.
2. For each note, one at a time:
   - Read the JSON and look at the screenshot it names (`screenshot`, same folder). The note is
     Ladi's words; the picture shows what they saw. The HUD (scores, buttons) is DOM and is not in
     the picture; its text is in `game.hud`.
   - Use the state to place the moment: `game.room.shrine` (map) and `teams`, `game.you` (tile
     position, mode, guild), `game.camera`, `game.tick`, `game.botLog`, `recentErrors`, and
     `git.commit` / `clientCommit` (the code it was running; if HEAD has moved on, check whether the
     bug is already gone).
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
