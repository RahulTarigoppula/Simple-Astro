# Brief for anyone adding a feature in 5.0

Read `docs/AGENT-BRIEF-V4.md` first: all of its "Hard rules", "Looking at your work" and "Report back" sections
still apply. This page only adds what changed since, and what 5.0 is for.

## What 5.0 is for
Vyomaphala should be a real alternative to pay-per-minute astrology apps: it answers the questions people pay an
astrologer for, on the device, free, **with the reasons shown**, and with no fear and nothing to sell. Every new
feature is judged on that: a plain answer first, the reasons under it, the classical source named, and an honest
line where tradition is uncertain or schools differ.

## Voice (stricter than before, because the subjects are heavier)
- "Tradition associates this period with…", "the chart leans towards…". Never "you will". Never a promised date:
  give **windows** ("between March 2027 and August 2028 tradition sees partnership favoured"), and say that
  choices and circumstances decide.
- No health, death, legal or money advice. No remedies, gemstones, mantras, pujas or donations, even when the
  classical texts list them: say "tradition lists observances for this; Vyomaphala does not prescribe any".
- Nothing frightening. A difficult factor is stated once, plainly, with how long it lasts and what softens it.
- Never invent a classical rule. If you are not sure a rule is classical, leave it out or mark it as a common
  modern convention. Cite through `src/engine/citations.ts` / `src/data/citations.json` (add entries there only
  if your task says you own them; otherwise put a `CITATIONS` constant in your own engine file and tell the lead).
- Do not reword or touch Rahul's story or the "252 hours" lines. Keep internal names (`chowki`, `vyom-` keys, routes).

## New since the V4 brief (use these, do not rebuild them)
- **Heavy work never runs on the main thread.** Anything over ~50 ms goes through `src/platform/compute`:
  `useCompute(job, args | null, key)` returns `undefined` while pending and the cached value on re-mount. Add your
  job to `src/platform/compute/jobs.ts` with **one exact-string Edit that appends to the registry** (others are
  appending too; never rewrite the file). Args and results must be plain data.
- **Loading** is a skeleton, not text: see `.v-sk`, `.v-sk--card`, `.v-sk--line`, `.v-sk--dial` in
  `src/styles/interact.css` and how `src/features/home/HomeScreen.tsx` uses them.
- **Touch**: pressed states, `.v-swipe` + `useSwipe` (`src/components/ui/gesture/`), `.v-seg--pill` + `SegPill`.
- **Find**: `src/features/find/index.ts` indexes every screen. Do not edit it; tell the lead your route, title,
  one-line description and synonyms.
- **Life events**: `db.events` (`LifeEventRow` in `src/data/db.ts`), `saveLifeEvent` / `listLifeEvents` /
  `deleteLifeEvent` in `src/data/repo.ts`, `useLifeEvents(profileId)` in `src/app/hooks.ts`.
- **Settings** has `notify` (`NotifySettings` in `src/engine/types.ts`) and `language` (`en|hi|ta|te`).
- Reference screens for the look: `src/features/home/` (picture band, timeline, tiles), `src/features/pick/`,
  `src/features/festivals/`. The picture at the top must be **drawn from your feature's real numbers**.

## Looks and speed are part of "done"
- Screenshot every state in dark and light, phone (`m`, `s`), 320 px (`x`) and desktop (`d`), and fix what looks
  wrong. A screen that is a wall of rows is not done: one picture, one answer, at most four calm blocks, the rest
  folded.
- Your screen must be interactive within one frame of its chunk loading: render the frame and skeleton first,
  let numbers arrive through `useCompute`.

## Files
Only the files your task names, plus **one line** in `src/app/router.tsx` (exact-string Edit) and, if you add a
compute job, one appended entry in `src/platform/compute/jobs.ts`. Do not touch `HomeScreen.tsx`, `Page.tsx`,
`Ledge.tsx`, `tokens.css`, `ui.css`, `interact.css`, `db.ts`, `repo.ts`, `types.ts`, `package.json`, docs or the
changelog unless your task says so. Do not commit, push, build (`npm run build`), or run the whole test suite.
