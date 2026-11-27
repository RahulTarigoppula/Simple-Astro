# Changelog

## 5.1.0 (2026-11-27)

No big new feature. Rahul asked whether 5.0 was the best it could be; this release is the answer: eight reviews of the whole app (looks, ease of use, stability, speed, correctness), each from real screenshots or measurements, and the fixes they led to.

### Results that were wrong and are now right
- **Wedding and housewarming dates.** Compared with Drik Panchang's 96 wedding dates for 2027 (New Delhi), the engine offered 34; it now offers 78. A day was read only at noon, so stars that begin in the evening were missed: these two occasions are now read sunrise to next sunrise, and the card says when the star and lunar day hold. Tuesdays are no longer excluded (they count against the day). Venus out of sight is found from its rising and setting, not a fixed distance (19 Jul to 16 Sep 2027; Drik prints 21 Jul to 9 Sep). The 4th, 9th and 14th lunar days stay excluded and the screen says so. Details in `docs/VERIFICATION-LOG.md`.
- **Tamil ten-fold match:** the Dina rule followed the wrong list; corrected. Gana, Strī-dīrgha and Vaśya now say that schools differ.
- **A birth time could be minutes off** for a few old time zones (found at Apia, 1911). Fixed.
- **Near the polar circle** a day could come out with no length, leaving every slot empty. Fixed.
- **Sāḍe Sātī** was described in three vocabularies on three screens; now first, middle and last part everywhere.
- **Without a birth time** Ask never says "Strong", and the timeline says its chapter is likely, not certain.

### Safer
- A damaged backup with nothing in it could erase everything and report success. It is now refused and nothing is touched; a full device and a damaged file each get their own message.
- A saved person with a missing field vanished from every list, and a garbled one could crash screens. People are now mended when the database opens; anything unreadable is set aside, not lost.
- A screen whose file fails to load (after an update, or offline) showed an empty page. It now shows a plain message and reloads once by itself. A last-resort error screen surrounds the whole app.
- Deleting a person also removes what was kept about them outside the database.
- Two thousand random births (1900 to 2100, every latitude, odd time zones) now run through every engine in the tests.

### Easier
- **Add a person:** a half-filled form survives closing the app. The keyboard's Search key works on the place step.
- **All tools:** one calm list per group on a phone (it was tall tiles with cut-off text), seven groups of at most four.
- **Guide:** "Start here" with three steps, then the same groups as All tools (it was a list of seventeen).
- **Ask:** tapping a question no longer throws the screen to the top; it opens much sooner on a repeat visit.
- **Names:** one-tap favourites; 197 names that begin with a joined sound (Krishna, Priya) behind a labelled switch, and 47 names in B under the Va sounds, each with a line saying it is a modern habit or an almanac reading, not the old table. Nine meanings corrected, two names removed.
- **Occasion:** the reason and the time sit under the date at the top.
- **Palm:** "Use a photo I already have" from the start; every failure explains itself.
- **Move to another phone:** every failure has its own message inside the sheet; very long names no longer make an unreadable code.
- **Explore:** Back returns to where you came from; a link to the whole list.
- **Find:** "language", "dark mode", "text size", "when will I get married" and a dozen more now find the right screen.
- **Settings:** rows say what they do ("Vibration", what "Where you are now" is for).
- Dosha and What is changing have a Back button. Six new glossary words (Manglik, Kāla Sarpa, combustion, Varṣaphala, Munthā, rectification).

### Looks
- Telugu, Hindi and Tamil: titles and rows no longer overflow at 320 px or on Festivals; the Home hint no longer runs over the arc.
- Festivals at night opened on 500 px of empty sky. Fixed.
- 320 px phones: fixes on Home, the almanac, Life chapters, Settings, Names, Occasion, Explore, the birth-time check and the top bar.
- Printed reports no longer come out with black margins from the dark theme.

### Faster
- First open of Today on a slowed phone profile: the day's answer in 0.63 s (was 1.14 s); blocking time 144 ms (was 324 ms). Fonts and Home's code now download alongside the app, and the offline copy waits until the first screen is up.
- Pressing or resting on any link starts fetching its screen.
- Date formatting is built once, not per row (it was 0.3 to 0.4 s of opening Festivals).
- The offline copy is 0.17 MB smaller (unused font alphabets dropped).

### Wording
- Forecast themes no longer mention health or debts, and nothing "promises".

### Not changed, on purpose
- The yearly chart still names no year lord.
- The place list (1.8 MB) is still part of the offline copy, so place search works without a connection.

## 5.0.0 (2026-11-27)

4.x made the app broad, quick and pleasant. 5.0 aims it at one thing: being a real alternative to paying an astrologer by the minute. It answers the questions people actually ask, on the device, free, with the reasons shown, with nothing to sell and nothing to fear. Existing engine results are unchanged.

### Ask and understand
- **Ask the chart.** Thirty questions under Work and study, Love and marriage, Home and family, Travel and moving, Money and property (as a life area, never advice), Self and direction, and Timing. Each answer is a word or one to three dated windows, then the reasons for and against in plain words with the Sanskrit term, what would change the picture and when, and what tradition cannot say. Built only on widely taught rules: houses and their lords, natural significators, the running life chapter and sub-chapter, Jupiter and Saturn counted from the Moon. No yogas, no percentages. It has its own tab.
- **Life timeline.** The whole life as a ribbon of chapters you can slide along, each explained for this chart, with Sāḍe Sātī shaded. Add your own turning points in three taps and see which chapter each fell in and whether tradition links that period to that kind of event, beside how many would fit by chance.
- **Dosha check.** Manglik, Kāla Sarpa and Sāḍe Sātī on one calm screen: whether each applies, why, what cancels it, how long it lasts, and how sure tradition itself is ("later convention", "schools differ"). Pitṛ doṣa is described but never counted, because it has no agreed rule. No remedies.
- **What is changing for you.** The year's slow changes (Saturn, Jupiter and the nodes changing sign, retrogrades, eclipses, chapter changes, Sāḍe Sātī phases) explained for this chart before they happen, with a card on Today for the next big one.
- **Yearly chart (Varṣaphala).** The chart for the moment the Sun returns to its birth place each year, found to under a second: the Munthā and its house, the year's rising sign and its lord. The year lord is deliberately not named, because the strength reckoning that chooses it is not implemented, and the screen says so.
- **Check the birth time.** How long the rising sign and birth star hold around the recorded time, and how nearby times fit your own life events. A mirror, not a way to find the true time; "Use this time" always asks first and keeps a way back.

### Choose a day
- **A date for an occasion.** Wedding, housewarming, a vehicle, a naming ceremony, an opening, a journey: each with its own accepted stars, lunar days and weekdays and its classical exclusions (combust Jupiter or Venus, the extra month, the Sun in Dhanus, eclipses and more), weighed for everyone involved. Every rule is stated on the screen, with what is only regional marked as such.

### Family
- **Compare matches.** Everyone else saved on the device ranked against one person, side by side in columns or swipeable cards, and a two-page **match report** to print or save as PDF.
- **Names for a baby.** 1,915 names with meanings, filed under the opening sound tradition gives each quarter of the birth star, with a shortlist to share. Sounds with few or no names say so and offer the nearest sound as custom.
- **Move to another phone.** A person as a QR code the other phone scans (or a line of text to paste), and everything as the existing encrypted file. No account, no server. The QR encoder is our own; all 84 test symbols decoded correctly with an independent decoder.

### Every day
- **Telugu, Hindi and Tamil.** Today, the tab bar, Find, the almanac, festivals, the tools hub and the add-person flow are fully translated, including the sentences the engine composes for the day. Other screens stay in English with one line saying so. Chosen in Settings or on the welcome screen. A glossary of terms is in `src/i18n/GLOSSARY.md`.
- **Read aloud.** A speaker button on Today, Forecast, the almanac, Match and the chart reads the screen in the device's own voice, sentence by sentence, at three speeds. On Android a small native bridge uses the phone's text-to-speech; only on-device voices are used.
- **Reminders and a home-screen widget (Android).** A morning line with the day's word and hours, the evening before a festival, and slow-planet changes, all scheduled by the phone itself. The widget shows the day's word, number and the line for the current hour.
- **All tools.** One screen with everything, grouped. The tabs are now Today, Chart, Ask, Forecast and More; Match and Explore live under More (and in the desktop side menu).

### Speed and looks
- Every new screen opens on a picture drawn from its own numbers and loads its numbers in the background worker. On the production build with the processor slowed four times, each new screen is readable in under a second.
- The first-load script grew by 2.5 kB (gzip) for all of the above; the 1,915 names load only when that screen opens.

### Data and dependencies
- The on-device database moves to schema version 3 (one new table, `events`, for life events). Existing data is kept. A backup made by 5.0 cannot be restored by an older build.
- One new dependency: `@capacitor/local-notifications` 8.3.1 (MIT). Android gains the notification permission; exact-alarm permission is explicitly removed.

## 4.1.0 (2026-11-17)

4.0 added a great deal. 4.1 makes it quicker, simpler to find your way in, and something you can touch. The engine's results are unchanged.

### Faster
- **Heavy reckoning runs in the background.** The year story, sky events, the family's day, the next good day, festivals and the days of "Pick a good day" are worked out in a web worker (`src/platform/compute`), so the screen never freezes while they arrive, and each answer is remembered while the app is open. Without worker support the same work runs when the screen is idle.
- **Today opens at once on a repeat visit.** The worked-out day is kept on the device (one entry, replaced each day, removed with "delete everything") and shown before the chart is even read.
- **The first tap no longer stalls.** Sound start-up moved out of the tap; nothing is built at all when sound is off.
- **Tabs are warmed.** After the first screen is up, the other tabs' code is loaded quietly.
- Measured on the production build with the processor slowed four times (a mid-range phone): Chart tab 3.8 s to 0.5 s, Forecast 1.6 s to 1.0 s, Today on a repeat visit 1.1 s to 0.4 s, and the longest freeze on Today from 0.9 s to 0.1 s.
- Planet positions asked for twice within one reckoning are remembered exactly (same numbers, fewer sums).

### Simpler
- **Find anything.** A magnifier at the top of every screen (also "/" or Ctrl/Cmd+K) opens one sheet: tiles for every main screen, and a search across screens, people, planets, signs, stars, festivals, things to do and every explained word. Spelling is forgiving ("rahu", "sade sati", "kundli", "panchang").
- **Adding a person.** Step one is only the name. Tradition is chosen for you (the family's, else from the birth place) and can be changed on the last step; writing hand moved under "More options". Messages appear beside the field. The last step reads everything back with an Edit on each line. "Try an example" on the welcome screen is one tap and one confirm.
- **Today is shorter and clearer.** The doors to everything else are tiles with a live line each, the life areas take one line each, and the times list is folded under the timeline.
- "How to use" lists everything the app now does.

### Interactive
- **The day under your finger.** "Good times today" is a timeline of the twelve daylight hours: tap or slide along it to read any hour (good, ordinary, or the pause), with "now" marked. One control for the keyboard too.
- **"Is today good for…?"** Tap what you have in mind (travel, an important talk, a new start…) for today's answer in a word, the reason for and against, the best time, and the way to better days.
- **Swipe** the Forecast and the almanac left or right to move a day (or week, month…); arrow keys do the same; a pill brings you back to today.
- **Every touch answers.** Pressed states on every control, no tap delay, a tab mark that slides, tapping the current tab scrolls to the top, a short fade between screens, and skeletons in place of "Reading the sky…". Hover styles apply only where there is a mouse. All still under "reduce motion".

## 4.0.0 (2026-11-17)

3.x made the app good to look at. 4.0 makes it do far more: seven new features, each worked out on the device from the same engine, each opening on a true picture. The engine's existing results are unchanged.

### New
- **Pick a good day.** Choose what you want to do (start something new, travel, an important talk, begin a course, move home, buy for the home, a celebration, creative work) and see the best days ahead for you, soonest first, each with its reasons for and against in plain words and the best time of that day. Weighs the lunar day, the weekday, the class of the Moon's star, and for a person the tārā-bala and candra-bala from their birth star and Moon sign. Two weeks, 45 days or three months.
- **Festivals and fasts.** The Hindu festival calendar for the year ahead, computed for your place from the real Moon and Sun: about thirty festivals, each chosen by its own rule (the lunar day at sunrise, midday, dusk or midnight), every Ekādaśī by name, Pradoṣa, full and new Moon days, Saṅkaṣṭī, the Sun's entries and eclipses. Each row says how its day was chosen and opens that day's almanac. Tested against the published 2026 and 2027 dates.
- **Family today.** Everyone saved on the device on one screen: each person's day in a word and a number on a shared picture, best day first, with what the day is best for; and the family's coming birthdays and monthly star birthdays.
- **Your days (journal).** One tap a day to say how the day really went, with an optional note. The journal shows the weeks as a grid, what you said inside what the sky had said, and how often the two agreed. A mirror, not a score. Kept only on the device and included in the encrypted backup.
- **Share cards.** "My day", "Our match" and "My stars" as a picture to send to family: drawn on the device, first name only, with a switch to hide the name. Never the birth date, time or place.
- **Your year ahead.** The next twelve months as a short tap-through story: best months, months to go gently, your life chapter, where Jupiter and Saturn travel for you, your strongest areas, and the days worth circling.
- **Birth report.** The whole birth chart as a clean three-page document to print or save as a PDF: birth details, the reading in simple words, the birth and ninth-part charts, the planet table, life chapters with dates, the notable combinations and the method.
- **Name sound.** The opening sound tradition gives a name from the quarter of the birth star, under "Your birth in other traditions".

### Better
- Today now carries the journal card, the next good day, the family's day and the next festival, and a share button on the sky.
- The "Good times today" card is a proper two-column list.
- The almanac opens on any date from a link (`#/today?d=2026-11-24`).
- Full and half Moons in "Coming up in the sky" are drawn in the Moon's own colour in the light theme (the full Moon was a black disc).
- The desktop side menu lists the new screens.

### Data
- The on-device database moves to schema version 2 (one new table, `journal`). Existing data is kept as is. A backup made by 4.0 cannot be restored by an older build; older backups restore in 4.0.

## 3.1.0 (2026-11-16)

3.0 was clean but plain. 3.1 keeps the calm ivory-and-ink page and opens every tab on a picture: a full-width band at the top that shows the answer as a true picture of the sky, drawn from the same numbers as the text, with the page sliding up over it. Nothing in the engine changed.

### Every picture is real
- **Today: the living sky.** The colour follows the real hour at your place (night, dawn, day, golden hour, dusk). The Sun rides its arc from sunrise to sunset with the good hours lit in green and Rāhu Kāla in red; after dark the Moon rides the arc in its true phase among stars. The day's word sits inside the arc and the score counts up.
- **Chart, About you:** your own piece of sky, the real catalogue stars behind the Moon when you were born, with the Moon in its phase that night and your birth star's span lit.
- **Chart, Life chapters:** your life as one arc, each chapter a segment in proportion to its real dates, with a "You are here" mark.
- **Chart, Planets:** the birth chart draws itself line by line. **Now:** the twelve signs as a ring with today's planets in their real places.
- **Forecast:** a day is the sky dial for that day; a week, quarter and year are a flowing curve of the real scores; a month is thirty bars. Today and the best day are marked, and you can tap a day.
- **Partner match:** two glowing discs that overlap by the real score, inside a ring of 36 beads with the earned points lit.
- **Almanac:** a large Moon in its true phase, with the lunar day in words.
- **Explore:** the zodiac as a ring of real stars with the Sun, Moon and planets where they are today; sign, star and planet pages open on that part of the real sky.
- **Palm:** a hand whose heart, head and life lines draw themselves; after a photo, your traced print is the picture.
- **Add a person:** steps slide; the last step shows the Moon among the stars of the birth star before you save.
- **About, the story, and the not-found page** open on real star maps.

### Motion
- Pictures draw in once, numbers count up, and the blocks under a band rise into place one after another. Everything stands still, and complete, when the phone asks for reduced motion.

## 3.0.0 (2026-11-16)

A second redesign, of the look and of how much is on each screen. 2.0 fixed the way around the app but still read as a dark dashboard: navy and violet gradients, an outline around everything, small type, boxes inside boxes and very long screens. 3.0 is "ivory and ink": warm paper, ink text, serif headings, one warm accent, cards with no outlines, and about half as much on every screen. The engine, the numbers and everything saved on the device are unchanged. The design is written down in docs/DESIGN-V3.md.

### The look
- **Warm paper and ink** in both themes: an ivory page with white cards in Light, a warm near-black page with charcoal cards in Dark. No blue, violet, gradients, glows or star specks behind pages. Pictures of the night sky stay night.
- **Serif headings** (Source Serif 4, which draws Sanskrit letters such as ā, ī, ṇ, ś correctly); Inter for everything else. Bigger type and more space throughout.
- **One accent**, a warm terracotta, used sparingly. The main button is plain ink. Green, blue, amber and red are used only for Strong, Good, Mixed and Go gently, always with the word.
- Planet symbols, the birth chart figure and the sky wheel are drawn in thin ink lines.

### Less on every screen
- **Today:** the day's word set large with the score beside it, the sentence, and "Good for" / "Go easy on" in the same card. Good times is one sentence and one bar, with the full list in a fold. The grid of shortcuts is one list.
- **Chart:** About you is one answer ("Gentle, imaginative, spiritual"), three rows, one card of plus points and cautions, and a list. Life chapters leads with the chapter you are in and how far through it. Planets shows the figure with one key, and a calmer table. Now leads with one sentence.
- **Forecast:** every view leads with one word and one sentence. Day is about half its old length; Week is seven rows, Month a plain calendar with the best days listed, Quarter and Year one row per month (tap to open it). The astrology is one group of folds at the bottom.
- **Partner match:** two faces, the answer, the five things as one list, one thing to try; everything else is folded under "More detail".
- **People:** one row per person; Chart, Forecast, Match, Palm, Edit, Backup and Delete are behind one ⋯ button.
- **Almanac:** today in plain words at the top ("7th day of the growing Moon"), the five parts as one list, then Good and Avoid as two short lists. Slots and Hours open at the present moment.
- **Explore:** one list instead of a grid; detail pages lead with one paragraph and fold the rest.
- **Add a person:** one large question per step, calmer choices, the same checks.
- **Settings:** grouped rows (Look, Sound and motion, Your data, Advanced, About), with Delete everything quiet at the bottom.
- **Palm, Guide, About, the intro and the not-found page** follow the same look.

## 2.0.0 (2026-11-16)

A redesign of the whole app for people who have never used an astrology app. 1.x opened on a list of features, had six tabs that overlapped, long screens of equal-weight cards with Sanskrit in the headings, and a form that was saved by holding a seal. 2.0 answers first, in plain words, and keeps the astrology one tap behind. The engine, the numbers and everything saved on the device are unchanged. The design is written down in docs/DESIGN-V2.md.

### One way around the app
- **Five tabs:** Today, Chart, Forecast, Match, Explore. A docked bar on phones, a labelled rail on a desk.
- **One person in view.** A chip at the top right of every screen names the person. Tap it to switch person, add one, or open People, Settings, How to use and About. Screens about a person follow the switch.
- Every other screen has a Back button in the same place. Tap is the only gesture; holding is kept only for deleting.
- The intro's Skip and its last slide go straight into the app.

### Today (the new home)
- Opens on **your day**: a score out of 100 with one word (Bright, Steady, Mixed, Quiet) and one sentence.
- Good for / Go easy on, **good times today** on a sunrise-to-sunset bar with the best hours and the time to pause new starts, your life areas as seven short meters, the Moon and lunar day, shortcuts, and what is coming up in the sky.
- With nobody saved it is a short welcome with one button, what you get, and three things to look at first.

### Add a person
- **Four short steps** (Who, When, Where, Check) with one question group each, a progress bar, and a plain **Save** button. Everything the old form guarded is kept: am or pm never assumed, the time read back in words, a place that must be picked, the Moon sign, birth star and rising sign shown before saving, clock-change warnings, unknown time, editing.
- The example person fills all four steps and opens the last one.

### Chart
- Four views instead of one long page: **About you** (three key facts, plus points and what to watch, love and work, the chapter you are in), **Life chapters** (the one running now, then all nine), **Chart** (the figure, the nine planets, then folds for the almanac at birth, divisional charts, patterns, strength points and house cusps), **Now** (today for this chart, where the planets are, Saturn's long seasons).

### Forecast
- Day, Week, Month, Quarter and Year open on the same answer card. Week is a tappable strip of days, Month a calendar of small bars with the best days named, Quarter and Year a row per month. Life areas open to say why. The astrology behind it is folded under "The astrology behind this".

### Partner match, Palm reading, People
- **Match:** two person slots, then the score out of 100 with a verdict, the five things people ask, what is strongest and what to work on, the signs of marriage. The 36 points, Porutham, schools and both charts are folds.
- **Palm reading:** three steps and one button before a photo; after it, one card per line with how clearly it was seen.
- **People:** a card per person with Chart, Forecast, Match and Edit; backup and delete under More.

### Almanac, Explore, Settings, Guide, About
- **Almanac** (opened from Today): the day in plain words first, then Day, Good & bad slots, Planet hours and Month; 12-hour times; previous and next day buttons.
- **Explore** is a directory: Planets, Signs, Stars, Numbers, Chinese zodiac, the story, the almanac, the guide, then your own Moon sign, birth star and rising sign. The sky wheel has its own page.
- **Settings** in four groups (Look, Your data, Advanced, About) with a line under each setting saying what it does.
- **Guide** as six steps, **About** with the numbers as a grid and the detail in folds. Rahul's own words are unchanged.

### Tested as a first-time family member on a phone, then fixed
- **A real light theme.** Settings, Theme: Auto, Dark, Light. Auto now follows the phone's own light or dark setting (it used to follow the Sun at the birthplace). Pictures of the night sky (the intro, the story, the sky at birth, the sky wheel, the palm camera) stay dark on purpose.
- **Text size:** Normal, Large, Larger, in Settings.
- **Where you are now.** Today's good hours, sunrise and sunset, the almanac and the forecast's days were worked out for the birthplace, which is wrong for anyone who has moved. "Times are for … Change" on Today, the Almanac and the Forecast (and a row in Settings) sets the town you live in. The birth chart never changes.
- **Add a person keeps what you typed.** A reload, the Back button or leaving and coming back carries on where you left off; Next and Save stay on screen in a bar at the bottom; no tab bar under the form; no warning before anything is typed; towns are listed as "Vijayawada, Andhra Pradesh, India" without coordinates.
- **Chart:** the figure is labelled Su, Mo, Ma… with a key under it and appears at once (Devanagari is a choice in Settings); the inner view is called Planets; the Now view opens with one plain sentence and three chips, Saturn's seasons in plain words, and the transit table in a fold; the planet table fits a small phone.
- **One scale of words** everywhere (Strong, Good, Mixed, Go gently), and Today says where each reading comes from: the day from the Moon, the life areas from the slower planets.
- **Partner match** is the one name for that feature; a line explains why swapping the two people can change a few points; a low traditional score is worded with respect.
- The person chip always names the person on screen and keeps the view when switching; next and previous pages start at the top; times in "Coming up in the sky" are 12-hour.

### Under the hood
- One style layer (src/styles/ui.css) and one page frame (src/components/ui/Page.tsx) for every screen; 114 unused rules removed from the old sheets; the old home, brass dial, drums and ring carousel are deleted.
- 775 automated tests and 26 browser tests (they walk the new flows, the four chart views, the person chip and the light theme). Settings shows version 2.0.0.

## 1.3.0 (2026-10-19)

### The Android app
- A signed APK of the same app, for sideloading: camera for the palm reading, everything offline, no store, no account. Built with Capacitor from the web build without a service worker (the APK ships every file), signed with a release key kept outside the repository.
- The Android build is named Vyomaphala and wears the astral colours (splash, status bar, icon background).
- Fixed: the Android web build failed to resolve the PWA register module; it is now a no-op shim on Android.
- Fixed: Android packaging strips a .gz suffix from assets and inflates them, which broke the offline place search inside the APK; the gazetteer file is now named .bin (same gzip bytes, sniffed on load).
- The APK for this version is in release/ with its SHA-256; later versions go on GitHub Releases once the signing secrets are set.

### Fast on a phone
Measured on a four-times-slowed phone profile: the main thread used to be busy about 95% of the time while the app sat idle, and a screen took 1.8 to 2.8 seconds of work to open. Now idle is idle, and every screen opens in under 0.8 seconds of work (the chart in 0.08).
- The flicker loop that rewrote two root variables every 80 ms is gone (nothing read them), the starfield no longer drifts or twinkles, and content panes no longer blur what is behind them (the Ledge, toasts and sheets keep their glass).
- "Full detail" on a chart is built only when it is opened; nothing in it is computed before that.
- No forced layout on the chart screen: the chart figure and the Sāḍe Sātī ribbon measure after paint.
- "Coming up in the sky" searches the next 45 days after the screen has painted, and remembers the result for an hour.
- The light sweep on the Home cards runs three times, then rests.

### Tested as a first-time family member
- The intro plays once per device, not once per browser session; its last slide leads to "How to use it" and then Home.
- The tradition question (North Indian, Telugu, Tamil) comes right after the name, before any names are shown; the example button hides once typing starts; the technical strip moved under Advanced.
- Telugu and Tamil readers see Latin letters on the chart figure instead of Devanagari.
- Plus and minus points never contradict each other on the simple card.
- Every house in the forecast says which frame it is counted from (Moon sign or rising sign).
- Manglik in one sentence ("Mars doṣa from Candra, cancelled by an exception"); the Partner screen's Moon-sign badge shows the sign glyph, not a number.
- "ends 10:52 tomorrow" instead of "+1"; "Rāhu Kāla, pause new starts"; "Venus hour" in best hours.
- Home's privacy card says the one thing that is sent (anonymous screen counts, switchable off); the clock says "until you add a person".
- Backup words without cipher jargon; "Prepare for offline" sits under Your data; "Devanagari digits" says where it applies.

### Tested as an adversary, and on the heavy screens
- Palm reading works offline after "Prepare for offline" (the cached model loader was never matched because of a Vary header).
- A retaken palm photo replaces the earlier one, so "delete this palm photo" leaves nothing of that hand behind.
- The 3-D sky dome is precached; if it still cannot load, the painted sky stays instead of an error page, and it no longer bleeds through the dome on wide screens.
- Light text on the dark sky (the Today pager, the sky poster, the capture frame, the dome) uses one ink token; it was using the glass colour and was unreadable.
- Roots cards: tap the right of a card to go on, the left to go back; a card taller than the screen waits for you.
- Picking a day on the phone's month grid opens that day.
- Leaving an edit for "Add a person" starts from an empty form (the old person's details used to carry over).
- "Settings changed in another tab" offers a button to work the chart out again; in one tab, charts simply use the new settings.
- The Settings chart style applies to North Indian people again (Telugu and Tamil keep the South Indian grid).
- Manual clock offset starts from the place's own offset, not +05:30; empty coordinates cannot be used; years outside 1800 to 2100 are named.
- Clock-change messages read in plain words and open Advanced for you; "4:30 in the morning" instead of "at night".
- The simple card keeps the Sanskrit beside a Telugu or Tamil name.
- The forecast headline names the planet that helps and the one that asks for care, so two periods never read alike; life chapters say their theme in a phrase ("bringing the heart and home to the front") instead of a list of keywords; citation marks are tappable.
- From a code review of all of the above: "Play the intro at start" replays it again; the year box waits for four digits before judging the range; only a real clock-change gap is called one; the Advanced panel reopens on each new clock trouble; a failed dome download is retried next time; the painted sky hides under the dome on older WebViews too; Roots cards measure their height live. Settings shows version 1.3.0; 717 automated tests and 22 browser tests.

## 1.2.0 (2026-10-18)

### The app is now Vyomaphala (व्योमफल)
- Vyom alone was shared by too many apps. Vyomaphala is Sanskrit for "the fruit of the sky": vyoma, the heavens, and phala, what they yield, the same phala as in phalita jyotiṣa, the predictive branch of Indian astrology. The compound follows karmaphala, "the fruit of action", a word everyone knows.
- The name and its meaning appear in the intro, the Guide, About and the README. Internal storage keys are unchanged, so nothing saved is lost.

### Add a person, reviewed again
- **am or pm is never assumed.** Picking an hour no longer selects "am" by itself; the form says "Was it am or pm? Tap one." until one is tapped.
- Editing a person whose time of birth is unknown no longer pre-fills noon as a real time.
- Plainer words everywhere on the form: "Search online", "Automatic / Manual", "Place name, Latitude, Longitude", and the clock-change notes say where the Advanced switch is.
- One hold saves one person, even if the seal is held twice.

### Fixes found in review
- **Weekday from the civil calendar.** Vāra, and with it Rāhu Kāla, Yamagaṇḍa, Guḷika and the horā, now follow the time zone of the place; a few islands (Samoa, Kiribati, Tonga) keep a calendar a day ahead of their longitude.
- **A daśā always runs.** After the first 120-year cycle the lookup wraps into the next, so a centenarian's chart still shows a life chapter.
- Forecast periods in zones with daylight saving start and end at local midnight on both sides of a clock change.
- Kaṇṭaka Śani means Saturn in the 4th from the Moon everywhere (the forecast used to also call the 7th and 10th by that name).
- The app never reloads itself for an update while a person is being added or edited; it waits for the next screen.
- A stale screen after a new release offers a Reload button instead of claiming it was never downloaded.
- "Prepare for offline" now also fetches the 3-D sky dome, OpenCV and the second MediaPipe build, so the Sky and Palm screens truly work offline.
- "Delete everything" no longer switches anonymous counting back on for someone who had turned it off.
- The place index stays loaded between visits (it took seconds to rebuild on a phone).
- "Last backed up" is stamped only after the file was really saved.
- Dates still print on an older device that does not know a newer time-zone name.
- Settings shows version 1.2.0; 714 automated tests and 22 browser tests.
- Telugu and Tamil readers now see their own sign and star names in the planet ledger, the birth almanac, the Partner Compatibility screen and the time-unknown note, not only on the first card.
- The birth chart is called "Birth chart" beside Janam Patri; the People menu says "Partner Compatibility with…"; the clock on Home is 12-hour; the Nāḍī line talks about family, not health; today's star shows its English word; buttons meet the 44 px touch size.

## 1.1.0 (2026-10-18)

### Birth details you cannot get wrong by accident
Wrong stars and signs almost always came from the entry form, not the maths (the engine still matches Swiss Ephemeris on every golden chart). The brass drums with their 24-hour clock are gone from Add a person.

- **Date of birth** is three plain boxes: day, month by name, year. An impossible day (31 February) is named, never silently clamped.
- **Time of birth** is a 12-hour clock with **am / pm** chosen by hand, and a sentence that reads it back: "7:25 in the morning (07:25)" or "7:25 in the evening (19:25)".
- **Place of birth** is never assumed. The form starts empty and cannot be saved until a real town is picked from the list; Bengaluru is no longer filled in for everyone.
- **Check before you save**: the Moon sign, birth star (with pada) and rising sign appear as soon as the details are complete, in the person's own tradition's names, so a wrong am/pm, day or town is caught here and not on the chart.
- Every birth time on the chart, the people list and the sky poster now prints the 12-hour way ("7:25 am"), with the 24-hour form beside it on the chart.
- The manual clock offset under Advanced uses two plain selects instead of drums.
- Settings shows version 1.1.0; 710 automated tests.

## 1.0.0 (2026-10-14)

Vyom 1.0. **18 weeks × 7 days × 2 hours = 252 hours** of work and dedication by Rahul (RT): planning, building, gathering and cleaning data, and checking every chart.

- The intro's last slide, Home and About now say it, with the numbers: 252 hours, 82,505 places, 9,096 real stars, 50 charts checked against Swiss Ephemeris, 708 tests.
- Settings shows version 1.0.0.
- Everything from 0.11 to 0.13 is in: Your life in simple words, Partner Compatibility with Signs of marriage, the plain Home with how to use, how it was made and your privacy, and automatic updates that never touch saved data.

## 0.13.0 (2026-10-14)

### Partner Compatibility, a top feature
- Now called **Partner Compatibility** everywhere, with its own place in the main bar (Partner) and a big card on Home.
- New **Signs of marriage** checklist: minds that click, an easy everyday life, trust that grows, natural closeness, no worry for health and children, and Manglik in balance.

### A simpler Home
- Home now shows only what Vyom can do, each in a few plain words, then **How to use** in three steps.
- **How Vyom was made**: about 18 weeks of work by Rahul (RT), with the numbers.
- **Your data stays yours**: no sign up, no login, everything worked out on this device, nobody can see anyone else's people, delete everything any time.
- "Coming up in the sky" moved to the Today screen.
- Cards glow and catch a slow sweep of light; How to use has numbered steps.

## 0.12.0 (2026-10-14)

### Bond and marriage
- Pick two people and Vyom shows how they fit, in plain words: a bond score out of 100, and five parts people actually ask about: **Understanding**, **Companionship**, **Trust**, **Closeness**, and **Family and health**. Each has a bar and one line on what it means.
- What is strongest together, what to work on, what each person brings (from their Moon sign), one practical thing to try, and the Manglik check in one sentence.
- Every one of the 36 Guna Milan points is counted exactly once, so the bond score is simply the traditional total as a percentage. The full 36-bead Guna Milan, every rule and the South Indian Porutham sit behind **Full detail (astro tech)**.
- Home has a **Bond and marriage** card.

## 0.11.0 (2026-10-14)

### Always the latest version
- The app now updates itself: it checks for a new version on every visit and every 30 minutes, and reloads once when one arrives. Only the app's own files are replaced. People, charts and settings live in the browser's database and are never touched. If you are typing, it waits until you move to another screen.

### Simple first
- Every chart now opens with **In simple words**: who you are at heart (Moon sign), your birth star, your birth-date numbers, plus points and things to watch out for, love, work, and the life chapter you are in right now. The full chart, almanac and every number sit behind **Full detail (astro tech)**.
- Adding a person says **Place of birth**.

### The intro
- Plain sentences, no dashes. The last slide shows how Vyom was made: about 18 weeks of planning, building, gathering and cleaning data by Rahul (RT), with the numbers.
- A short **How to use Vyom** step before Home: add yourself, read your day, tap ⓘ on any word.
- Em-dashes removed from every screen.

## 0.10.0 (2026-10-14)

### Your tradition, per person
- Adding a person now asks **How do you read your chart?** North Indian, Telugu or Tamil. It sets the names shown (Telugu and Tamil rāśi and nakṣatra names, with the Sanskrit beside them) and draws the South Indian chart for Telugu and Tamil readers. The sky and the calculation are the same everywhere in India (Lahiri), so nothing about the positions changes.
- The birth star card warns when the Moon was within about an hour of a nakṣatra or sign edge, where a slightly different birth time would read differently.

### Polish
- Today's month calendar speaks plain English: 5↑ / 11↓ for the lunar day, Full and New, Ek for Ekādaśī, ☉ when the Sun changes sign.
- Forecast without a person explains what you'll get before asking for birth details.
- The 108 badge on Numerology is a circle again.

## 0.9.0 (2026-10-14)

### Privacy
- Settings: **What Vyom keeps, and where** (only in this browser; a plain list of what is stored) and **Hold to delete everything**, which empties every table and Vyom's browser flags.
- **Anonymous usage counts** through GoatCounter: screens opened (ids stripped) and a few named taps (intro skipped, forecast tabs, Surprise me, story played, person added, palm camera). No cookies, no names, no birth details, no ids, no referrer. Off when no counter code is set, under Do Not Track / Global Privacy Control, on localhost, in automation, or when switched off in Settings. The bundle guard still bans every other tracker.
- About and the Guide now say exactly this.

### Polish
- Palm reading: open layout, a plain title, a one-line intro.
- Today: the dial sits on open sky.
- Removed rule-of-three slogans from About and the Roots epilogue.

## 0.8.0 (2026-10-14)

- **About Vyom** (#/about): how Vyom was made. Rahul's note on the 18 weeks it took; Vyom in numbers; every data source with its licence, what we used it for and how we cleaned it; every algorithm in plain English; how each part was checked (Swiss Ephemeris, Drik Panchang, PyJHora, the classical texts, 695 tests, a privacy test); privacy. Linked from Home and Settings.
- Add a person: the clock offset control folds under Advanced.

## 0.7.1 (2026-10-14)

- Every user-facing sentence rewritten without em-dashes and without stock phrases: short, plain sentences across screens, the glossary, the myths, Roots, forecasts and rules.
- Rahul's quotes: punctuation only (no word changed).
- Explore: chips to start the wheel at your birth star, Moon sign and rising sign; a Surprise me button; off-topic cards removed; no orphan fact box.
- Forecast: the low tone reads Quiet instead of Testing; hour chips in the body font.

## 0.7.0, 2026-10-14

Simpler everywhere.
- **Settings** is one plain page with a visible ✕: Look & feel (theme, chart style, sound, intro), Your data (backup and restore). Everything technical folds under Advanced; credits fold under About.
- **Compatibility**: a one-line verdict in plain English with the flagged factors and a karma note; Mars doṣa instead of "Manglik / bhaṅga noted"; the South Indian Porutham check folds away and says "agrees / doesn't".
- **Palm**: titled "Palm reading", with one line on what you'll get.

## 0.6.3, 2026-10-14

Review pass on the rest of the app.
- Chart: the birth chart comes first; the profile moves below it; the leftover scroll "rollers" (glowing bars at the top and bottom) are gone.
- Today: inauspicious times in warm text instead of yellow marker strokes; the jargon-heavy Tārā · Candra · Daśā card is removed (Home and Forecast cover it in plain English).
- Settings: Display first; the technical ayanāṃśa section follows as "Accuracy"; "Colophon" is now "About Vyom".
- Plainer copy: Back instead of "⇩ home", "no photo yet", "Open the camera", no stray dot in the forecast hint, no "New" badge in the Guide.

## 0.6.2, 2026-10-14

- The intro, re-cut as one continuous story: the universe narrows to the pale blue dot, life and the people who looked up, then Rahul's own words, one thought per frame, large, quoted and signed. No act labels, no extra trivia; scenes carry over between frames instead of restarting, and the dawn breaks as he says "then I understood".

## 0.6.1, 2026-10-14

### The maker's story, in his own words
- The intro's last three scenes now quote Rahul's own words, tidied only for grammar and signed. Nothing is paraphrased or added. Removed lines that were never his: "the Mahābhārata in full… the commentaries", "gods as people who chose", "turned them into questions", "do the planets decide our lives", the weather-forecast line, and an earlier claim about reading books on Jyotiṣa.
- The terrace scene no longer shows figures that implied a memory he never described: a diya, with the names of the epics rising into the night.
- His story lives only in the intro, which plays when Vyom opens. The Roots prologue, the Home "story behind Vyom" card and the Guide's maker card are gone; the intro can be replayed from Settings.

### Fact fixes
- The Moon is "he" in the myth of the 27 nakṣatras (the epilogue said "her").
- Sāmudrika Śāstra: replaced an unsupported "legend" with what is commonly stated, traditionally credited to a sage named Samudra.
- Red sanders: "grows wild almost nowhere but the hills of Andhra Pradesh" (it also reaches small border areas).
- The epilogue is no longer labelled "From the maker".

## 0.6.0, 2026-10-14

### The Journey
- Vyom now opens with a **two-minute cinematic journey**, drawn live on canvas: the observable universe (93 billion light-years), the Milky Way and "you are here", the Solar System, the pale blue dot, a forest of three trillion trees, Neelakurinji blooming once in twelve years under Jupiter's arc, star-stuff looking up at the Seven Sages, then **a summer night on a terrace**, a grandparent telling the Rāmāyaṇa by a diya, **the question** ("is any of it real?"), and the answer: **karma, not fate**. It plays once per visit, can be skipped, replayed from Home or Roots, and turned off in Settings. No music; respects reduced motion.

### The maker's story
- The Prologue now tells it in full: childhood with the Rāmāyaṇa and Mahābhārata; Amish Tripathi's Shiva and Ram books; countless books and audiobooks on the Mahābhārata and the Vedas; the question "are the doṣas true?"; and the answer, predictions are possibilities, karma is ours. Every forecast ends with the same note.

### Forecasts, personal
- **Your guide for today**: good for / go easy on, best hours (benefic horās outside Rāhu Kāla), the day's colour.
- **Life, area by area**: career, money, love, health, mind, home and luck, each read from planets in your own houses (classical gochara table) and their aṣṭakavarga strength, with the reason.
- **Touching your birth chart**: transiting planets within orb of your natal planets and rising degree.
- **How well each planet travels for you**: aṣṭakavarga bindus for every transit (BPHS ch. 66).
- Day-by-day notes for the week.

### A calmer, plainer app
- Home rebuilt around one hierarchy: greeting and a sentence about tonight's Moon, the live wheel, today for you, three doors, what's coming up in the sky, the story invitation, then everything else.
- People is a clear list of cards (forecast, compare, ⋯), no more bundle and thread.
- Plain words everywhere: person instead of leaf, save instead of seal, delete instead of burn, encrypted backup instead of wax envelope, Settings instead of drawer.
- Roots is one experience: Start the story, chapter rings and a table of contents.
- Custom line icons replace emoji in forecasts.

## 0.5.0, 2026-10-13

### Explore, reimagined
- **The Sky Wheel**: one interactive wheel of the 27 nakṣatras, 12 rāśis and the nine grahas where they are right now. Drag to turn it, tap anything to bring it to the top; keyboard: ← → along a ring, ↑ ↓ between rings, Enter to play.
- **Story panel** beside the wheel: the **real stars** of that slice of the zodiac (Yale Bright Star Catalogue, turned to sidereal ecliptic coordinates), the myth, the meaning, facts, where it is now and where it sits in your chart.
- **Story mode**: a full-screen player with progress bars, tap or arrow keys to move, hold to pause, and line art that draws itself, for every graha, rāśi and nakṣatra, and for Roots.

### Roots, with a beginning and an end
- A **Prologue** in the maker's own words, why a software engineer who works on AI, curious after years of reading, built Vyom: facts first, stories second, fear never.
- An **Epilogue** that brings the story back to the reader.
- Chapters as **story rings**; "Start the story" plays all 18 cards. "A note from the maker" also appears on Home and in the Guide.

## 0.4.0, 2026-10-13

Chart engine unchanged; no chart moves. Saved people and settings carry over (storage keys are unchanged).

### Renamed: Vyom
- The app is now **Vyom (व्योम)**, Sanskrit for "the sky". The old name, Chowki, meant a low wooden stool.

### New
- **Forecasts** (#/forecast): day, week, month, quarter and year. Each planet's house from the natal Moon is checked against the classical favourable houses (Phaladīpikā ch. 26); days add Tārā-bala and Candra-bala; long periods weigh Jupiter, Saturn and the nodes. Shows *working for you* / *go gently with*, a day-by-day or month-by-month chart with the best day, the running daśā chapters, the Sāḍe Sātī phase, the period's sky events and the numerology personal year.
- **Coming up in the sky**: full and new moons, Ekādaśī, lunar and solar eclipses with visibility from the place, saṅkrāntis, sign changes and retrograde stations, all solved from the ephemeris.
- **Explore** (#/explore): the nine grahas (myth, meaning, day, colour, gem, vehicle, mantra, the real astronomy, where it is now), the twelve rāśis (element, quality, ruler, body, nakṣatras inside, who is there now), the 27 nakṣatras (deity, symbol, stars, myth, gaṇa, yoni), numerology (root, destiny, Chaldean name number, personal year, number friendship) and the Chinese zodiac (the Great Race; the year from the real Chinese New Year new moon).
- **Cosmic profile** on Home and the chart: rising sign, Moon sign, birth star with its deity, Sun sign (Indian and Western), Chinese zodiac and numbers; each card opens its story.
- **Today for you** on Home: the day's tone, the Moon's house and star, the life chapter, and a door to the full forecast.
- Navagraha medallions, a slow mandala behind the live wheel, and story links in every explanation.

### Changed
- Navigation: Home · Chart · Forecast · Today · Explore · People (Settings is the gear on Home).
- People open untied by default with plain labels; cards are solid so the delete tray never shows through.
- The forecast month calendar lines up with weekdays; the profile reflows in narrow columns.

## 0.3.0, 2026-10-13

Engine unchanged; no chart moves.

### New look
- **Astral redesign**: deep-space background with a slow starfield, glass panels, aurora accents, Sora / Inter / JetBrains Mono / Noto Sans Devanagari. Instruments (Today's dial, the sky's time ring, the ayanāṃśa ruler) are redrawn in cool "moonsteel".
- **Home** is a dashboard: today's almanac at a glance, a **live zodiac wheel** (planets where they are right now, the rising sign here, your Moon sign), and tiles for every feature.
- Navigation is a floating bar on phones and a side rail on desktop.

### Plain English
- An **ⓘ** beside every traditional term opens a simple explanation, an in-depth one, and how Chowki calculates it.
- **Guide** (#/guide): what's real astronomy and what's tradition, how to use the app, privacy, and a searchable glossary of 50+ terms.
- **Roots** (#/story): 16 story cards, the Navagraha, the Moon's 27 wives, Rāhu's eclipse, Dhruva, the Saptarṣi, Vedāṅga Jyotiṣa, Parāśara, the Yavanajātaka, Āryabhaṭa, Varāhamihira and zero, Jantar Mantar, palmistry, numerology, and the 1955 calendar reform, ending with the person's **root and destiny numbers**.
- English names beside Sanskrit everywhere: planets and signs in the chart table, simple labels on every Today row and Guna Milan factor, English labels on the zodiac wheel.

### Fixes
- The CSP hash for the theme bootstrap is now computed at build time.
- Tests no longer depend on the time of day or a fast CI runner.

## 0.2.0, 2026-10-12

Engine defaults unchanged (`ENGINE_EPOCH = 1`); no existing chart moves.

### New
- **Gochar** on the patri: transits now, house from the natal Moon and the Lagna, favourable houses and
  vedha (Phaladīpikā ch. 26), and a **Sāḍe-sātī ribbon** from birth to +90 years with Kaṇṭaka/Aṣṭama
  Śani, exact ingress dates (retrograde re-entries included).
- **Daily card** on the desk and Today's leaf: the person's Tārā-bala and Candra-bala for today and the
  running daśā (MD · AD · PD, until when).
- **Aṣṭakavarga** (BPHS ch. 66): Sarvāṣṭakavarga drawn as a chart, the seven Bhinnāṣṭakavargas as a
  matrix, invariants 48/49/39/54/56/52/39 and 337 enforced; **Bhāva Chalit** table with graha shifts.
- **Today's leaf**: Choghaḍiyā (day and night), Horā, a **month calendar** (tithi at sunrise, Moon phase,
  Ekādaśī / Pūrṇimā / Amāvasyā / saṅkrānti marks, keyboard grid), Brahma-muhūrta and Godhūli.
- **Guna Milan**: the **Daśa Porutham** thread (Rajju and Vedha weighed heaviest), both charts side by
  side on desktop, "what the tradition weighs" and exception notes per koota, and Copy summary.
- **Aṣṭakūṭa school** in the Drawer: North Indian (common), now the default, or PyJHora · saravali; they
  differ in Varṇa of earth/air signs, the Vaśya table and Yoni Aśva × Mṛga, and Milan names the school.
- **Birth time unknown**: a leaf can be cast for local noon; the patri says what still holds and whether
  the Moon changed nakṣatra that day.
- **Print · save as PDF** for the patri (a clean manuscript stylesheet with the full daśā table).
- **Devanagari digits** for ledger degrees; a backup-age reminder in the Drawer.

### Verified
- Panchang against drikpanchang.com on 6 days × 3 cities under the Drik preset: every name matches; sunrise,
  sunset and all five end times within 2 minutes (Drik prints minutes). The upper-limb sunrise is Drik's.
- Biome now runs locally and is clean; 676 unit tests and 22 end-to-end tests pass (incl. a no-sideways-
  overflow check on every route at phone width).


## 0.1.0, 2026-10-06 (first build; not yet tagged)

**Engine defaults:** ayanāṃśa Lahiri SE-true · true node · 365.25-day daśā year · upper-limb sunrise
with refraction · whole-sign houses. `ENGINE_EPOCH = 1`.

### The desk
- Chowki home: parapet sky strip with the real Sun/Moon/planets over the active birthplace, greeting
  with today's tithi/nakṣatra/vāra and Rāhu Kāla, desk objects (leaf bundle, brass dial, rolled patri,
  loupe, diya, drawer), long-press labels, swipe-up to the Rooftop; night desk / morning terrace by the
  real solar altitude, diya as manual override, 1/f lamp flicker driving every shadow; tithi fill-light.
- Writing the leaf: five brass drums (drag 1:1, BRASS inertia, detents with tick + haptic, impossible
  dates refused with a dull tick, typed entry, keyboard spinbutton), offline gazetteer search with
  historical names (Bombay, Madras, Calcutta…), opt-in online lookup (Open-Meteo → Nominatim, asked once,
  names only), manual coordinates, engraved strip `ZONE · OFFSET · JD · LAGNA` updating live while the
  hour drum scrubs the sky, Bombay Time +04:51 and manual offset overrides, hold-to-seal.
- Janam Patri: brass rollers bound to scroll progress, overscroll lac seal (hold to recompute; haldi
  "recompute" tab after a preset change), birth panchang with end-time footnotes, ink-drawn North/South
  Kundli with the sindoor tilak and a paper-flip between them, the brass loupe with planet snapping and an
  engraved readout, graha ledger (arcseconds, ℞, boundary asterisk only within 2′ with a cross-preset
  footnote), divisional pager D9/D2/D3/D7/D10/D12/D30/D60, Viṃśottarī ribbon with MD → AD → PD folds,
  32 cited yogas with cancellations, colophon with every preset and the cast time.
- Today's leaf, the leaf bundle (fan/untie, Burn, per-leaf actions), Guna Milan on a 36-bead mala
  (bead-slide, lac doṣa beads, tap to skip), the Rooftop sky (painted d3-geo sky + lazy R3F dome with
  BSC5 stars, ±12 h scrub ring, 1080×1920 poster), Hast Rekha capture and reading, the Drawer (ayanāṃśa
  dial segment, node, daśā year, sunrise, chart style/script, lamp, sound, haptics, Calm desk, offline
  warm-up, encrypted export/import, colophon).

### Correctness
- 50 golden charts vs Swiss Ephemeris (Moshier): Sun ≤ 2.4″, Moon ≤ 4″, planets ≤ 19.5″, Lagna ≤ 0.3″,
  true node ≤ 32″. Identical reference-chart hash under TZ = America/Denver, UTC, Asia/Kolkata.
- Ashtakoota checked against PyJHora's 11 664-pair table (see docs/HANDOFF.md for the school decisions).
- §0.1a of the implementation prompt had Mars/Mercury/Venus ~5′ off (no precession) and a mean-node Rāhu
  under a true-node heading; the fixtures now use Swiss Ephemeris numbers. Revatī × Rohiṇī scores 19.

### Privacy
- Zero off-origin requests across a full session (Playwright); CSP `connect-src` lists exactly the two
  place-lookup origins; exports are AES-GCM-256 / PBKDF2 600 000; Burn deletes a profile and its prints in
  one transaction; no analytics, no accounts.
