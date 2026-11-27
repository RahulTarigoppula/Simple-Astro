# Hand-off, what is built, what only you can do

Written 2026-10-06 at the end of the first build session. The code, tests, CI workflows and the
Android shell are in this repository and committed on `main` locally. **Nothing has been pushed
anywhere**, creating a public repo, a keystore and secrets needs your accounts and your decisions.

## 0000000. Version 5.1.0 (2026-11-27): the quality pass

You asked to finish what the hand-off left open and whether 5.0 was the best it could be. It was not. Eight reviews went through the whole app; what they found and fixed is the 5.1.0 entry of `CHANGELOG.md`. `release/Vyomaphala-5.1.0.apk` (versionCode 510) is signed with the same key. The brief is `docs/AGENT-BRIEF-V51.md`.

From the 5.0 list, now done: occasion dates compared with a published almanac (78 of Drik's 96 wedding dates for 2027; see `docs/VERIFICATION-LOG.md`); the porutham tables re-read against two sources (Dina was wrong); name meanings read through once (9 corrected, 2 removed); joined-sound and B names added; the add-person draft survives closing the app; the flaky browser test.

**Still only you can do:**
- **The phone checks**: reminders, the widget, read aloud, QR scanning, the camera. This PC had too little free memory to run an Android emulator.
- **The Telugu, Hindi and Tamil wording.** Only layout was fixed, not wording.
- **Name meanings**: the read-through was from knowledge, not a dictionary; the 244 added names were not web-checked.

Decisions taken (all reversible):
- **Tuesday weddings are shown** (counted against, never Strong) because the published lists print them.
- **Joined sounds** go by the first consonant and the next vowel, "ṛ" read as "ri" (Krishna under Ki). Telugu speakers say "kru"; that reading is not offered. 22 such names reduce to sounds the table lacks and appear only in search.
- **B names** sit under Va, Vi, Vu, Ve, Vo. The Rohiṇī reading is sourced; Ve/Vo as Be/Bo for Mṛgaśira is from knowledge only.
- **"Coming up in the sky" left Home** (it is on the almanac and Festivals) to shorten the first screen.
- **Ask keeps the day's slow-planet sky** in `localStorage` (`vyom-ask-sky`); the add-person draft is `vyom-leaf-draft`; unreadable saved people go to `vyom-unreadable-people`. All are removed by "Delete everything".
- **Libraries are in their own file** so an update does not re-download them; this made the first-load script 4 kB larger (317 kB; the limit is now 325 kB).
- **Planet pages still list each planet's gem and mantra** as lore. Say if you want them gone.

Known and left: Home, Pick and Occasion use a stand-in day near the poles without saying so (only the almanac says it); the yearly chart has no year lord; the Names star picker text is cut at 320 px; most screens were re-shot after fixing only in the dark theme at phone width; Vashya (porutham) has no second source.

## 000000. Version 5.0.0 (2026-11-27): the alternative to paying an astrologer

You asked for everything in the plan that would make this a real alternative to AstroTalk-style apps, without forgetting looks and speed. All thirteen features are in; the list is the 5.0.0 entry of `CHANGELOG.md`. `release/Vyomaphala-5.0.0.apk` (versionCode 500) is signed with the same key. How the work was split is in `docs/AGENT-BRIEF-V5.md`.

**Please check first, as only you can:**
- **The Telugu** (then Hindi and Tamil) wording. It was written without a native reader. `src/i18n/GLOSSARY.md` lists the key terms in four languages; the ten things least sure of are at the end of this section.
- **On your phone:** reminders arriving (Settings, Reminders, "Send a test reminder"), the widget, read aloud actually speaking, and scanning a QR code phone to phone. None of these could be tried here.
- **The name meanings**: 1,915 were written from knowledge, not checked against a dictionary.

Decisions taken (all reversible):
- **Tabs are Today, Chart, Ask, Forecast, More.** Match and Explore moved under More.
- **Ask the chart is rule-based and on the device**, not an AI chat: thirty fixed questions. Children, parents, health and Manglik are left out on purpose. Verdict thresholds are a judgement.
- **The dosha headline counts three, not four.** Pitṛ doṣa has no agreed rule, so it is described and never counted. Kāla Sarpa is shown with the plain statement that the classical texts do not list it.
- **The yearly chart names no year lord** and no tri-rāśi lord: neither could be derived with confidence.
- **Occasion dates:** "Strong" needs a favoured star and nothing counted against; that scale is ours. Combustion uses fixed orbs, so almanacs may differ by a day or two. Dates were not compared with a printed almanac.
- **The life-event fit rule is broad** (about two in three periods fit by chance) and the screen says so.
- **Names:** names beginning with two consonants (Krishna, Priya, Shruti) are left out because the old table has no such sound.
- **Languages:** clock times drop am/pm for the part of the day ("ఉదయం 7:25"). Telugu and Tamil use the device's own fonts; none are bundled.
- **Read aloud never uses a network voice.** A phone whose engine cannot list its voices shows no button.
- **Reminders use the "where you are now" zone**, not the phone's, and inexact alarms, so they may arrive a few minutes late.
- **The database is at schema 3**; 5.0 backups do not restore in 4.x.

Not verified: anything on a real phone; printing the match report outside Chromium; the worker, camera and speech inside the Android WebView; Hindi screens beyond Today and the almanac; desktop width in the three languages.

Least-sure translations: Telugu tithi prefixes (శుద్ధ / బహుళ); the word for "Go gently" (నిదానంగా / संभलकर / நிதானமாக) and "Mixed"; Tamil yoga, karana and lunar month names; "చౌఘడియా"; nav labels for Life timeline, Explore and People; the grammar of the day's headline clauses; some festival names; the greetings; Save and Yesterday/Tomorrow in Hindi; star-class terms.

## 00000. Version 4.1.0 (2026-11-17): faster, simpler, interactive

You asked for the app to be optimised and made more user friendly, simple, interactive and intuitive. What changed is in the 4.1.0 entry of `CHANGELOG.md`. In short: heavy work moved to a background worker and Today's day is kept between visits; a Find sheet reaches every screen; adding a person starts with just a name; Today has a touchable hour timeline and "Is today good for…?"; swipes, pressed states and skeletons throughout. `release/Vyomaphala-4.1.0.apk` (versionCode 410) is signed with the same key.

Decisions taken (all reversible):
- **Today's day is kept in `localStorage`** under `vyom-day-cache` (one entry: the forecast, life areas, hours and sunrise/sunset for the active person and day). It never leaves the device, is replaced daily, and goes with "delete everything" or when nobody is saved.
- **Tradition is pre-selected** when adding a person: the last saved person's, else Telugu for Andhra Pradesh/Telangana, Tamil for Tamil Nadu/Puducherry, else North Indian. A choice made by hand is never overruled.
- **The hour timeline calls an hour "good"** exactly where the day guide already did; what an hour's planet suits is taken from the table "Pick a good day" already used.
- **Hover styles are mouse-only** now, and segmented controls are 44 px tall everywhere.
- The first-load script is about 37 kB larger (gzip) than 4.0; the check budget (350 kB) still passes.

Not verified: anything on a real phone (touch feel, haptics, the keyboard over the add-person form, sound start on iOS Safari); the background worker inside the Android WebView (it falls back to idle-time work if it cannot start).

## 0000. Version 4.0.0 (2026-11-17): seven new features

You asked for the live site to be reviewed and for many more features, built without supervision. What was found on the live site and what was added is in the 4.0.0 entry of `CHANGELOG.md`. In short: Pick a good day, Festivals and fasts, Family today, the journal ("Your days"), share cards, Your year ahead, the printable Birth report, and the name sound. `release/Vyomaphala-4.0.0.apk` (versionCode 400) is signed with the same key as before, so it installs over the old one.

Decisions taken (all reversible):
- **Festival dates follow the engine**, each festival by its own rule. They match the published 2026 and 2027 dates that were checked, except Janmāṣṭamī 2027, where the engine gives 24 August (the lunar day covers midnight that night); many calendars print the 25th. Families keep some festivals a day apart; the screen says so.
- **Pick a good day** uses the same Moon-strength list as the rest of the app (4th, 8th, 12th set aside). The weights between its five factors are a judgement, documented in `src/engine/pickday.ts`.
- **The journal needs database schema 2.** Old data is kept. A backup made by 4.0 will not restore in a 3.x build.
- **Your year ahead reads twelve month forecasts**, so its overall word can differ from the Forecast "Year" tab, which reads the calendar year from the slow planets only.
- **The birth report shows full birth details**, because it is the document the owner hands over. Share cards never do.
- **The birth report prints Kuja doṣa lines** exactly as the engine reports them (including "cancelled").
- The old "Print or save as PDF" button on the Planets view now opens the birth report.

Not verified: anything on a real phone (share sheet, story gestures, animation speed); printing in Firefox or Safari; a paper print.

How the work was split is in `docs/AGENT-BRIEF-V4.md`: one brief, one feature folder per feature, the lead wires entry points.

## 000. Version 3.1.0 (2026-11-16): the picture bands

You said 3.0 was still not good and asked to be impressed. 3.1.0 keeps the 3.0 page and adds a full-width, animated picture at the top of every tab, each drawn from the real numbers (see the last section of `docs/DESIGN-V3.md` and the 3.1.0 entry in `CHANGELOG.md`). `release/Vyomaphala-3.1.0.apk` (versionCode 310, same key). Not checked on a real phone: how smooth the animations are on a slow phone, the status bar over the picture, camera and haptics. Decisions you may want to reverse: Partner match keeps its own words (Excellent / Strong / Good / Needs work); the Almanac's Moon shrinks on the Slots, Hours and Month tabs; star pages no longer name the ringed brightest star, because it is not always the traditional one.

## 00. Version 3.0.0 (2026-11-16): the second redesign

You asked for a complete redesign again, cleaner. 3.0.0 changes the look ("ivory and ink": warm paper, serif headings, no outlines, one warm accent) and roughly halves what is on each screen. The rules are in `docs/DESIGN-V3.md`; the way around the app from 2.0 is unchanged. `release/Vyomaphala-3.0.0.apk` is signed with the same key, so it installs over 2.0.0 and keeps saved people (Gradle: `'-PversionCode=300' '-PversionName=3.0.0'`). Still not checked on a real phone: the camera, haptics, the status bar colour, the sticky Save bar with the keyboard open. Decisions you may want to reverse: planet symbols and the sky wheel are now one ink colour (the nine planet colours are gone); the Explore hub no longer shows "In the sky right now"; sunrise and sunset on the Almanac are in the heading, not a tappable row.

## 0. Version 2.0.0 (2026-11-16): the redesign, and what is left for you

The whole app was redesigned in one unattended session; what changed is in CHANGELOG.md and the design is in docs/DESIGN-V2.md. Everything is committed on `main` locally. **Nothing was pushed**, so the live site still shows 1.3.0 until you push.

- **To publish the website:** `git push origin main` (GitHub Pages deploys it; phones that have the app open update themselves).
- **The Android app:** `release/Vyomaphala-2.0.0.apk` is signed with the same key as 1.3.0, so it installs over it and keeps everyone's saved people. In PowerShell the Gradle arguments must be quoted: `& .gradlew.bat --no-daemon ':app:assembleRelease' '-PversionCode=200' '-PversionName=2.0.0'`.
- **Checked:** 775 unit tests, 26 browser tests (phone and desktop profiles, dark and light), lint, types, licences, bundle size. Not checked on a real phone: the camera, haptics, the status bar colour in the light theme, and the feel of the sticky Save bar with the on-screen keyboard.

Decisions taken without you (all reversible):

| Decision | Why |
|---|---|
| Five tabs (Today, Chart, Forecast, Match, Explore); People and Settings behind the person chip | Six overlapping tabs and a hidden person switch were the main sources of confusion. |
| Home is "Today" for the chosen person; the feature list is gone | The first screen should answer "how is my day", not list what the app can do. |
| Add a person is four steps with a Save button; hold-to-save is gone (hold stays for deleting) | Holding a seal was not discoverable. All the old checks are kept. |
| The intro's Skip and last slide go straight in; its "How to use" slide is removed | The welcome screen and the Guide do that job. The name's meaning moved to the last slide. |
| Theme: Auto follows the phone; "Day" is a real light theme | Auto used to follow the Sun at the birthplace, which nobody could predict, and Day was still dark. |
| "Where you are now" (Settings, Today, Almanac, Forecast) | Hours and sunrise were for the birthplace, wrong for anyone who has moved. Default is still the birthplace. |
| Chart figure labelled Su, Mo, Ma… by default | Devanagari abbreviations could not be read by many of the family; Devanagari is a choice under Settings, Advanced. |
| One scale of words: Strong, Good, Mixed, Go gently | Bright/Steady/Mixed/Quiet on one screen and Strong/Good/Mixed/Go gently on another read as contradictions. |
| "Partner match" is the one name (was also Partner Compatibility) | One thing, one name. |
| The planet facts still list each planet's gem | It is existing lore text; say if you want it removed. |

Known gaps: the Hindi/Tamil/Telugu interface is still not built; a draft of the add-person form is kept only until the tab is closed; the brass-era classes that remain in src/styles/kit.css style a few inner pieces (ledgers, sheets) and can be folded into ui.css later.

## 1. The web build, live

The code is on https://github.com/RahulTarigoppula/Simple-Astro (`main`). GitHub Pages deploys every push to `main` through
`.github/workflows/pages.yml` to **https://rahultarigoppula.github.io/Simple-Astro/**. On the phone: open it in Chrome → menu → *Install app*.
It works offline after the first load; Drawer → **Prepare for offline** also caches the palm model and the sky.

`.github/workflows/ci.yml` runs Biome, the scanners, all unit tests and the Playwright suite on every push;
a red CI run does not block the Pages deploy.

## 2. The Android APK (once, for the life of the app)

**Done on 2026-10-19 on this PC:** the release key lives at `C:/Work/vyomaphala-keystore/release.p12` (alias `release`, passphrase in `passphrase.txt` beside it, base64 in `release.p12.base64.txt`). Back those three files up in two places. A JDK 21 (`C:/Work/tools/jdk/jdk21`) and the Android SDK (`C:/Work/tools/sdk`) are installed for local builds; `android/local.properties` points at the SDK. The first signed APK (1.3.0) is in `release/`. To let GitHub build the next ones, set the four secrets below from those files (`gh auth login` first).

In **Git Bash, outside the repo** (`/c/Work` is not a git working tree):

```bash
cd /c/Work
openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -nodes -keyout jyoti.key.pem -out jyoti.cert.pem -subj "/CN=Vyomaphala/O=Vyomaphala/C=IN"
openssl pkcs12 -export -inkey jyoti.key.pem -in jyoti.cert.pem -name release -out jyoti-release.p12
base64 -w0 jyoti-release.p12 > jyoti-release.p12.b64
rm jyoti.key.pem jyoti.cert.pem
```

```powershell
# GitHub → Simple-Astro → Settings → Secrets and variables → Actions, or with the gh CLI:
gh secret set ANDROID_KEYSTORE_BASE64 --body (Get-Content "C:\Work\jyoti-release.p12.b64" -Raw).Trim()
gh secret set ANDROID_KEYSTORE_PASSWORD     # the passphrase you typed
gh secret set ANDROID_KEY_ALIAS --body release
gh secret set ANDROID_KEY_PASSWORD          # the same passphrase
git tag v0.2.0; git push origin v0.2.0      # → signed APK + SHA256SUMS on the Release
```

Back up `jyoti-release.p12` and its passphrase in two places before anything else, a lost key means
the phone refuses updates. A `workflow_dispatch` run without secrets still produces an *unsigned*
APK artifact for a smoke test; a tag without secrets fails on purpose.

## 3. Things to run once on your own machine

- **The phone checklist** (docs/IMPLEMENTATION-PROMPT.md §10.7) needs a real device: camera, haptics,
  edge-to-edge, predictive back, dome frame rate, install-over-update.
- **Drik Panchang comparison** (V-1, V-4): read 30 days of Bengaluru/Delhi/Chennai panchang names by
  hand into `src/engine/__fixtures__/panchang-drik.json`, scraping is deliberately not done.
- **Your own palm photos** go in `fixtures-private/` (git-ignored) for the ≥ 70 % confidence check.

## 4. Decisions taken while you were away (all reversible)

| Decision | Why |
|---|---|
| §0.1a planet longitudes replaced by Swiss Ephemeris values for Mars, Mercury, Venus, Jupiter | The doc's numbers were computed without precession (≈ 5′ off). The engine now agrees with Swiss Ephemeris (Moshier) within 20″ on 50 golden charts; Lagna within 0.3″. |
| Default node is the **true** node (as specified) | So the reference chart's Rāhu is Viśākhā 4 (true) rather than Anurādhā 1 (the doc's mean node). The Drawer switches it. |
| Ashtakoota has a Drawer **school** setting: **North Indian (common)** by default, or **PyJHora · saravali**; neither school's three PyJHora bugs are reproduced | The schools differ in Varṇa of earth/air signs, the Vaśya 5×5 (North table re-typed from onlinejyotish.com + ganeshmitra.co.in) and Yoni Aśva × Mṛga. The PyJHora school is oracle-checked: raw 6 436 / 11 664; with the inverted Tārā, the Karka × Kumbha Bhakūṭa cell and the pada-based Dhanu/Makara Vaśya split modelled, 11 664 / 11 664. Revatī × Rohiṇī scores **19** in both schools (PyJHora also 19), not the doc's 20. |
| Sounds are synthesised with Web Audio (no Howler, no samples) | Zero bytes, nothing to license, no freesound account needed. |
| Gazetteer uses a custom compact index (no MiniSearch) | MiniSearch held ~120 MB of heap, too much for a 4 GB phone. Now 12.6 MB, ≤ 9 ms per search. |
| `shadcn/ui` not used; dialogs are native `<dialog>` | Focus trap, Esc and `aria-modal` come free, and no CLI/network step. |
| `INTERNET` stays in the Android manifest | It is an install-time *normal* permission needed for the opt-in place search; the only runtime permission is CAMERA. |
| CSP adds a `sha256-…` for the tiny theme boot script and `data:` in `font-src` | Otherwise the no-flash theme bootstrap is blocked. |
| Vitest 5 instead of 3 | Vitest 3 does not support Vite 8. |
| Palm confidence adds a ridge-clarity factor; sharpness gauge uses half the Laplacian | Without them a blurred print scored ~0.95 and a 9×9-blurred checkerboard read as sharp. Calibrate both on real photos in `fixtures-private/`. |
| MediaPipe's `*_module_internal` wasm is not copied | The non-module loader never uses it; it saved 12 MB of APK. |
| The Rooftop dome is always night cloth | It shows the sidereal zodiac and the stars at the birth moment even for a daytime birth, a star map, not a weather report. |

## 5. Known gaps (next session)

- Device-only checks: GPU delegate, `getUserMedia` inside the WebView, haptics, predictive back, dome frame rate.
- The Hindi/Tamil/Telugu UI is not built (the Drawer shows them as "on the way").
- The porutham tables follow one Tamil school from memory, worth a read by someone who practises it.
- MediaPipe tries to post telemetry to `odml.pa.googleapis.com`; the CSP blocks it (console noise only).
