# Verification log

Day-1 claims (IMPLEMENTATION-PROMPT §10.8) and the gates, as measured on 2026-10-06 on the build
machine (Windows 11, Node 22.17.0, Chrome via Playwright 1.5x). Phone rows wait for a device.

| # | Claim | Result | Evidence |
|---|---|---|---|
| V-1 | Drik's Lahiri = SE-mean + 24.3″ | **Pass (indirect)**, under `drik-mean` all angas and end times match Drik on 6 days × 3 cities to ≤ 2 min | `src/engine/panchang.drik.test.ts` |
| V-2 | JHora/SE Lahiri at 2000-01-01 0h UT ≈ 23°51′11″ | **Pass**, SE gives 23°51′11.53″ (doc 11.3″) | `src/engine/__fixtures__/oracle-notes.md` |
| V-3 | Node type of the reference numbers | **Found:** §0.1a used the **mean** node; true node gives Rāhu 211.8219° (Viśākhā 4) | oracle-notes.md; default stays `true` |
| V-4 | Panchang sunrise convention vs Drik | **Pass**, upper limb + refraction matches Drik's sunrise/sunset within a minute (disc-centre is 3-4 min off) | `src/engine/__fixtures__/panchang-drik.json` |
| V-5 | Ashtakoota 100 % vs PyJHora | **Partial:** 6 436 / 11 664 raw; 11 664 / 11 664 once three PyJHora defects are modelled (inverted Tārā, Karka×Kumbha Bhakūṭa cell, pada-split Vaśya) | `src/engine/ashtakoota.oracle.test.ts` |
| V-6 | astronomy-engine under Vite 8 + TS strict, true-of-date | **Pass**, 50 charts within 20″ of Swiss Ephemeris (Moon 4″, Lagna 0.3″) | `src/engine/golden.test.ts` |
| V-7 | panchangam-js runs in Node tests and never reaches `dist/` | **Pass** | oracle project; `scripts/check-bundle.mjs` |
| V-8 | tz-lookup on the golden coordinates | **Pass** (50/50 via the time tests) | `src/engine/time.test.ts` |
| V-9 | Runtime tzdb knows IST war spells and Madras +05:21:10 (Node) | **Pass** in Node 22 under three TZs; phone WebView **open** | tzdb guard test |
| V-10 | MediaPipe GPU delegate in the Android WebView | **Open** (device), loads in 0.6 s in desktop Chrome from self-hosted assets | `src/features/hast/mediapipe.ts` |
| V-11 | Model self-hosted under the sub-path | **Pass** locally (`/jyoti/models/hand_landmarker.task`, 7 819 105 B, runtime-cached) | `src/data/palm-model.json` |
| V-12 | OpenCV builds under Vite 8 and stays lazy | **Pass**, 10.8 MB chunk loaded only inside the palm worker; 13/13 Mats freed per run | build output; privacy spec |
| V-13 | Palm line extraction | **Pass on synthetic prints**, clean/shadow/henna: three lines ≥ 0.95 within 0.7 px RMS; blur: all < 0.6 → stylus offered; henna: no spurious line > 0.22. OpenCV path 1.3 s in the production build. Real palms: **open** (`fixtures-private/`) | `src/engine/palm/*.test.ts` |
| V-15 | BSC5 public domain, ≤ 60 kB | **Pass**, 9 096 stars in 45 492 B (5 080 are V ≤ 6.0; the rest fade) | `scripts/build-stars.mjs` |
| V-16 | Gazetteer ≤ 1.8 MB gz, search ≤ 60 ms | **Pass**, 1 775 407 B, 82 505 places, ≤ 9 ms per search, 12.6 MB heap | `src/data/places.test.ts` |
| V-17/18/19/21/22/23 | Pages, CORS from github.io, signed APK, predictive back, WebView fonts, developer account | **Open**, need the GitHub repo, keystore and a phone | docs/HANDOFF.md |

## Gates run locally

| Gate | Result |
|---|---|
| Vitest (all projects) | 676 / 676 pass, engine, 50 golden charts, Ashtakoota oracle, time zones, data layer, palm CV, sky, screens, design rules |
| Playwright (desktop-chromium + pixel-7) | 22 / 22 pass (adds no-horizontal-overflow on 9 routes): smoke, golden numbers on screen, zero leakage, CSP, axe (no serious/critical on 8 routes), offline after one visit |
| `check-licences.mjs` | 123 production packages, all OSI/OFL/CC0; no banned names |
| `check-no-biometrics.mjs` | no photographs, no EXIF, synthetic PNGs only |
| `check-bundle.mjs` | initial JS ≈ 229 kB gz (budget 350), CSS ≈ 13 kB gz (budget 30); no forbidden module |
| Precache | ≈ 4.2 MB (budget 6 MB); model, wasm, OpenCV and the dome are runtime-cached |
| `computePatri` | median 3.8-5.7 ms in Node (budget 60 ms) |
| Biome | clean (2026-10-12) |

## Occasion dates against almanacs (5.1, checked 2026-11-27)

What was compared: a wedding in 2027, for anyone, at New Delhi, from `weighOccasions` (`src/engine/occasion.ts`),
against three published sources read on the day: Drik Panchang's 2027 marriage dates for New Delhi (96 dates) and
its Shukra and Guru tara asta pages for 2026 and 2027; GaneshaSpeaks' 2027 marriage muhurat list (the same dates);
and tempora.ltd's computed 2027 list, which states its rules (57 dates). A few public pages were read, nothing scraped.

| Point | Published | Engine before | Engine now |
|---|---|---|---|
| Printed dates offered | 96 (Drik) | 34 of 96 | **78 of 96** |
| Tuesdays | listed by all three | left out | shown, counted against, never Strong |
| Star that begins in the evening or night | listed (day read sunrise to sunrise) | missed (read at noon only) | read sunrise to next sunrise; a date needs two hours with an accepted star and lunar day, clear of Vyatipata, Vaidhriti and Vishti; the card says when |
| Shukra asta 2027 | 21 Jul to 9 Sep (Drik); 17 Jul to 13 Sep (another calendar) | 7 Jul to 17 Sep (10 degrees of longitude) | 19 Jul to 16 Sep (rises or sets within 8 degrees of time, 32 minutes, of the Sun) |
| Shukra asta, Oct 2026 and Dec 2025 to Feb 2026 | 12 to 29 Oct; 11 Dec to 1 Feb | not checked | 11 to 29 Oct; 10 Dec to 6 Feb |
| Guru asta 2027 | 17 Aug to 13 Sep | 17 Aug to 14 Sep | unchanged |
| Sun in Dhanus (Kharmas) | no dates | no dates | unchanged |
| Adhika masa | none in 2027 | none | unchanged |
| Chaturmas (about 14 Jul to 9 Nov) and Sun in Mina (15 Mar to 14 Apr) | no dates in the three northern lists | offered, some as Strong, with a regional note | still offered with the note (southern almanacs hold weddings then), but **never Strong**, so they list after dates every school keeps |

Still different, on purpose, and said on the screen: the 4th, 9th and 14th lunar days (Drik lists them; the
manuals and tempora leave them out; the engine leaves them out: 11 of the 18 printed dates not offered); the ten
finer wedding flaws and the rising sign, which a printed almanac checks and the engine does not (so the engine
offers some dates the almanac drops). Drik's asta days come from a visibility model the engine does not copy:
ends differ by up to 8 days, and the screen says "up to a week".
Tests: `src/engine/occasion.almanac.test.ts` (11), `src/engine/occasion.test.ts` (26).

## The ten poruthams (5.1, checked 2026-11-27)

Each rule in `src/engine/porutham.ts` was read against two public descriptions that give the rules in full
(findyourfate.com "10 Porutham"; hindutone.com "Porutham explained"), with a third (stevehora.substack.com) for Dina.

| Porutham | Outcome |
|---|---|
| Dina | **Corrected.** Two descriptions print the list 2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24, 26; the engine used the bare remainder rule, which also tied the 17th, 22nd and 27th, and it left every shared star open. Now the list, and a shared star ties for the eight named stars. The remainder reading is named in the rule text. |
| Gana | Stands (same gana, or Deva with Manushya). Sources differ on Manushya with Rakshasa; the stricter reading is followed and now said. |
| Mahendra | Stands: 4, 7, 10, 13, 16, 19, 22, 25. |
| Stri-dirgha | Stands (beyond the 13th); "some accept beyond the 9th or 7th" now said. |
| Yoni | Stands: the seven sworn pairs, in both sources. |
| Rashi | Stands as already marked (6/8 open either way; the sources themselves disagree). |
| Rashyadhipati | Stands (friends or neutral agree, enmity does not). |
| Vashya | **Not verified**: neither page gave a readable table. Left as it was, marked "almanacs print slightly different tables". |
| Rajju | Stands: all 27 stars match both sources. |
| Vedha | Stands: all pairs match both sources. |
