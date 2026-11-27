# Brief for the 5.1 quality pass

Rahul asked: "Is this the best it can be made? Improve it from all angles: looks, ease of use, stability, speed,
functionality." 5.1 adds no big features. It finds what is weak in what exists and fixes it.

Read first: `docs/AGENT-BRIEF-V5.md` (voice, hard rules), `docs/DESIGN-V3.md` (the look), and skim
`docs/AGENT-BRIEF-V4.md` ("Hard rules", "Looking at your work"). All still apply.

## How to work
1. **Look before you judge.** Use the app as a first-time, non-technical family member on a phone would. Screenshot
   every screen and state you own (see below), open each image, and write down what is actually wrong: clipped or
   overlapping text, cramped or uneven spacing, a wall of rows, weak hierarchy, an unclear next step, a dead end,
   an empty or loading or error state that looks broken, jargon without a plain word, something that needs three
   taps and could need one, a control under 44 px, poor contrast, a picture that says nothing.
2. **Fix what you found**, most harmful first, in the files you own. Re-shoot and compare. Do not restyle things
   that are already good; do not add features nobody asked for. Small, sure improvements beat a rewrite.
3. **Keep every test green** in your folders (`npx vitest run <your paths>`), plus `npx tsc -b` and
   `npx biome check --write <your paths>` at the end. Add a test for each bug you fix.
4. **Report back** (short): what was wrong and fixed (file:line), what you found but could not fix because it is
   outside your files (exact file, what to change), what you chose not to change and why, what you did not verify.
   Do not claim something is checked unless you looked at it.

## Screenshots
The dev server is already running on http://localhost:5173 (do not start another, do not stop it).
`node scripts/shots2.mjs <outDir> <people 0|1|2> <sizes> route[=name] ...` seeds people and captures whole screens.
Sizes: `m` phone 390, `s` phone one screenful, `x` 320 px, `d` desktop 1280 (combine: `mxd`). Route tokens `{a}` `{b}`
are the two seeded people's ids. Env: `THEME=day` (light; default is dark), `MOTION=1`, `AT=<ISO time>`,
`CLICK="text|text"` (click before the shot), `KEYS="a|text"`, `WAIT=ms`. Write images to your own folder under the
scratch directory you are given, never into the repo. Shoot dark and light, `m` and `x` always, `d` for every screen
once. Zero people, one person and two people are different states; so are "birth time unknown" and long names.
The machine is short of memory and other agents are shooting too: run one shots2 process at a time, close what you open.

## Hard limits
- Edit only the files your task names. Shared files (`src/components/ui/**`, `src/styles/**`, `src/app/**`,
  `src/data/db.ts`, `src/data/repo.ts`, `src/engine/types.ts`, `package.json`, docs, changelog) belong to the lead
  unless your task says otherwise: report the exact change you want instead.
- No new dependencies. No colours outside `src/styles/tokens.css`. No commits, no pushes, no `npm run build`
  (unless your task says so), no whole-suite test runs.
- Never touch Rahul's story or the "252 hours" lines. Keep internal names (`chowki`, `vyom-` keys, routes, DB name).
- Voice: "tradition says", never "you will"; no health, death, money or legal advice; no remedies; no fear.
- Write plain ASCII-safe files with LF line endings (use the Edit/Write tools, not Python, for source files).
