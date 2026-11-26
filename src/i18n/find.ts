// Find, in the family's language. The index (src/features/find/index.ts) is built in English and its
// English keys are kept for matching. This adds, to every item, search keys in Telugu, Hindi and Tamil
// script (and a few common Latin spellings), whatever language the app is in, so "రాశి", "राशि", "ராசி",
// "జాతకం" or "कुंडली" find things; and, when the app is not in English, it shows each item's title and
// one-liner in that language.
import { GRAHA_LORE } from "../data/lore";
import { ACTIVITIES } from "../engine/pickday";
import { type FindItem, fold } from "../features/find/index";
import { type Key, type Lang, translate } from "./core";
import { FESTIVAL_NAME, FESTIVAL_NOTE } from "./engine/festivals";
import { NAMES, NATIVE_LANGS } from "./names";

/** Screen id → [title key, one-liner key]. Ids not listed here keep their English text. */
const SCREEN_KEYS: Record<string, readonly [Key, Key]> = {
  home: ["nav.today", "find.s.home.s"],
  add: ["find.s.add.t", "find.s.add.s"],
  chart: ["nav.chart", "tools.chart.s"],
  "chart-chapters": ["find.s.chart-chapters.t", "find.s.chart-chapters.s"],
  "chart-planets": ["find.s.chart-planets.t", "find.s.chart-planets.s"],
  "chart-now": ["find.s.chart-now.t", "find.s.chart-now.s"],
  "sky-at-birth": ["find.s.sky-at-birth.t", "find.s.sky-at-birth.s"],
  report: ["tools.report.t", "tools.report.s"],
  forecast: ["tools.forecast.t", "tools.forecast.s"],
  "forecast-week": ["find.s.forecast-week.t", "find.s.forecast-week.s"],
  "forecast-month": ["find.s.forecast-month.t", "find.s.forecast-month.s"],
  "forecast-quarter": ["find.s.forecast-quarter.t", "find.s.forecast-quarter.s"],
  "forecast-year": ["find.s.forecast-year.t", "find.s.forecast-year.s"],
  match: ["nav.match", "tools.match.s"],
  pick: ["tools.pick.t", "tools.pick.s"],
  festivals: ["nav.festivals", "tools.festivals.s"],
  family: ["nav.family", "tools.family.s"],
  journal: ["nav.journal", "tools.journal.s"],
  year: ["tools.year.t", "tools.year.s"],
  tools: ["nav.more.name", "find.s.tools.s"],
  occasion: ["tools.occasion.t", "tools.occasion.s"],
  names: ["tools.names.t", "tools.names.s"],
  transfer: ["tools.transfer.t", "tools.transfer.s"],
  reminders: ["tools.reminders.t", "tools.reminders.s"],
  ask: ["tools.ask.t", "tools.ask.s"],
  timeline: ["tools.timeline.t", "tools.timeline.s"],
  dosha: ["tools.dosha.t", "tools.dosha.s"],
  shortlist: ["tools.shortlist.t", "tools.shortlist.s"],
  varsha: ["tools.varsha.t", "tools.varsha.s"],
  alerts: ["tools.alerts.t", "tools.alerts.s"],
  rectify: ["tools.rectify.t", "tools.rectify.s"],
  palm: ["tools.palm.t", "tools.palm.s"],
  "palm-photo": ["find.s.palm-photo.t", "find.s.palm-photo.s"],
  almanac: ["find.s.almanac.t", "tools.almanac.s"],
  explore: ["nav.explore", "tools.explore.s"],
  "explore-planets": ["find.s.explore-planets.t", "find.s.explore-planets.s"],
  "explore-signs": ["find.s.explore-signs.t", "find.s.explore-signs.s"],
  "explore-stars": ["find.s.explore-stars.t", "find.s.explore-stars.s"],
  "explore-numbers": ["find.s.explore-numbers.t", "find.s.explore-numbers.s"],
  "explore-chinese": ["find.s.explore-chinese.t", "find.s.explore-chinese.s"],
  "explore-wheel": ["find.s.explore-wheel.t", "find.s.explore-wheel.s"],
  people: ["nav.people", "find.s.people.s"],
  edit: ["find.s.edit.t", "find.s.edit.s"],
  settings: ["nav.settings", "tools.settings.s"],
  guide: ["nav.guide", "tools.guide.s"],
  about: ["chip.about", "find.s.about.s"],
  story: ["find.s.story.t", "find.s.story.s"],
  intro: ["find.s.intro.t", "find.s.intro.s"],
};

/** What a family might type for a screen, in the three scripts and in common Latin spellings. Comma-separated. */
const SCREEN_WORDS: Record<string, string> = {
  home: "ఈ రోజు, నేడు, రాశిఫలం, దినఫలం, ee roju, आज, राशिफल, दैनिक राशिफल, aaj, இன்று, ராசிபலன், தினபலன், indru, rasi palan",
  chart: "జాతకం, జన్మ కుండలి, జాతక చక్రం, లగ్నం, jathakam, कुंडली, कुण्डली, जन्म कुंडली, जन्मपत्री, लग्न, ஜாதகம், ஜாதகக் கட்டம், லக்னம், jathagam, jadhagam",
  "chart-chapters": "దశ, దశలు, మహాదశ, दशा, महादशा, தசை, மகா தசை, தசா புக்தி, dasa",
  "chart-planets": "గ్రహాలు, గ్రహ స్థితి, ग्रह, ग्रह स्थिति, கிரகங்கள், கிரக நிலை",
  "chart-now": "గోచారం, गोचर, கோசாரம், கோச்சாரம், gocharam",
  forecast: "ఫలితాలు, భవిష్యత్తు, రాశి ఫలాలు, भविष्यफल, भविष्य, राशिफल, பலன்கள், ராசி பலன், எதிர்காலம், palan, phalalu",
  "forecast-week": "ఈ వారం, వార ఫలాలు, यह हफ़्ता, सप्ताह, साप्ताहिक राशिफल, இந்த வாரம், வார பலன்",
  "forecast-month": "ఈ నెల, మాస ఫలాలు, यह महीना, मासिक राशिफल, இந்த மாதம், மாத பலன்",
  "forecast-year": "ఈ సంవత్సరం, వార్షిక ఫలాలు, यह साल, वार्षिक राशिफल, இந்த ஆண்டு, ஆண்டு பலன்",
  match:
    "పొంతన, వివాహ పొంతన, జాతక పొంతన, పెళ్లి, గుణ మేళనం, मिलान, कुंडली मिलान, गुण मिलान, विवाह, शादी, பொருத்தம், திருமணப் பொருத்தம், ஜாதகப் பொருத்தம், கல்யாணம், pontana, milan",
  pick: "మంచి రోజు, ముహూర్తం, శుభ ముహూర్తం, शुभ दिन, शुभ मुहूर्त, मुहूर्त, நல்ல நாள், முகூர்த்தம், சுப முகூர்த்தம், நல்ல நேரம், manchi roju, nalla naal",
  festivals: "పండుగలు, పండుగ, ఉపవాసాలు, వ్రతాలు, त्योहार, व्रत, पर्व, பண்டிகைகள், பண்டிகை, விரதம், pandaga, panduga, tyohar, pandigai",
  family: "కుటుంబం, परिवार, குடும்பம், kutumbam, parivar, kudumbam",
  journal: "డైరీ, डायरी, நாட்குறிப்பு",
  year: "సంవత్సరం, साल, वर्ष, ஆண்டு, வருடம்",
  tools: "సాధనాలు, మరిన్ని, साधन, और, கருவிகள், மேலும்",
  occasion:
    "ముహూర్తం, పెళ్లి ముహూర్తం, గృహప్రవేశం, నామకరణం, मुहूर्त, विवाह मुहूर्त, गृह प्रवेश, नामकरण, முகூர்த்தம், திருமண முகூர்த்தம், கிரகப்பிரவேசம், பெயர் சூட்டல்",
  names: "పేర్లు, పాపాయి పేర్లు, నామకరణం, नाम, बच्चे के नाम, नामकरण, பெயர்கள், குழந்தை பெயர்கள்",
  reminders: "గుర్తు చేయడం, రిమైండర్, याद दिलाना, रिमाइंडर, நினைவூட்டல்",
  ask: "అడగండి, ప్రశ్న, पूछें, प्रश्न, सवाल, கேளுங்கள், கேள்வி",
  timeline: "జీవిత క్రమం, దశలు, जीवन क्रम, दशा, வாழ்க்கை வரிசை, தசை",
  dosha:
    "దోషం, కుజ దోషం, కాలసర్ప దోషం, ఏలినాటి శని, दोष, मांगलिक, मंगल दोष, काल सर्प, साढ़े साती, தோஷம், செவ்வாய் தோஷம், கால சர்ப்ப தோஷம், ஏழரைச் சனி, ஏழரை சனி, dosham, elinati shani",
  shortlist: "సంబంధాలు, रिश्ते, வரன், வரன்கள்",
  varsha: "వర్ష ఫలం, वर्षफल, வருஷ பலன்",
  alerts: "గ్రహ మార్పు, శని మార్పు, राशि परिवर्तन, ग्रह गोचर, பெயர்ச்சி, சனிப் பெயர்ச்சி, குருப் பெயர்ச்சி, சனி பெயர்ச்சி, குரு பெயர்ச்சி",
  rectify: "పుట్టిన సమయం, जन्म समय, பிறந்த நேரம்",
  palm: "హస్తరేఖలు, హస్త సాముద్రికం, అరచేయి, हस्तरेखा, हथेली, கைரேகை, உள்ளங்கை, hasta rekhalu, kai regai",
  almanac:
    "పంచాంగం, తిథి, నక్షత్రం, రాహుకాలం, వారం, యోగం, కరణం, సూర్యోదయం, panchangam, पंचांग, पञ्चांग, तिथि, नक्षत्र, राहुकाल, राहु काल, चौघड़िया, होरा, सूर्योदय, பஞ்சாங்கம், திதி, நட்சத்திரம், ராகு காலம், நல்ல நேரம், ஓரை, எமகண்டம், சூரிய உதயம்",
  explore: "తెలుసుకోండి, కథలు, जानें, कथाएँ, அறிந்துகொள்ள, கதைகள்",
  "explore-planets": "గ్రహాలు, నవగ్రహాలు, ग्रह, नवग्रह, கிரகங்கள், நவகிரகங்கள்",
  "explore-signs": "రాశి, రాశులు, राशि, राशियाँ, ராசி, ராசிகள், rasi, raasi, raashi",
  "explore-stars": "నక్షత్రం, నక్షత్రాలు, జన్మ నక్షత్రం, नक्षत्र, जन्म नक्षत्र, நட்சத்திரம், நட்சத்திரங்கள், ஜென்ம நட்சத்திரம், nakshatram, natchathiram",
  "explore-numbers": "సంఖ్యాశాస్త్రం, अंक ज्योतिष, எண் கணிதம்",
  people: "సభ్యులు, వ్యక్తులు, लोग, परिवार के लोग, நபர்கள், குடும்பத்தினர்",
  add: "చేర్చండి, కొత్త వ్యక్తి, जोड़ें, नया व्यक्ति, சேர்க்கவும், புதிய நபர்",
  edit: "మార్చండి, పుట్టిన వివరాలు, बदलें, जन्म विवरण, மாற்றுங்கள், பிறப்பு விவரங்கள்",
  settings: "సెట్టింగ్‌లు, భాష, బ్యాకప్, सेटिंग, भाषा, बैकअप, அமைப்புகள், மொழி, பேக்கப், language, telugu, hindi, tamil, bhasha, mozhi",
  guide: "సహాయం, వాడే విధానం, मदद, सहायता, உதவி",
  about: "గురించి, के बारे में, பற்றி",
  story: "కథ, कहानी, கதை",
};

/** The Find index calls two monthly fasts and the solar festival by shorter ids than the engine does. */
const FESTIVAL_ALIAS: Record<string, string> = { sankranti: "makara-sankranti", pradosh: "pradosha" };
const ECLIPSES = { te: "గ్రహణాలు", hi: "ग्रहण", ta: "கிரகணங்கள்" } as const;

const idOf = (item: FindItem): string => item.id.slice(item.id.indexOf(":") + 1);

/** Every native-script key for one item, all three languages together. */
function nativeKeys(item: FindItem): string[] {
  const id = idOf(item);
  const out: string[] = [];
  if (item.group === "screen") out.push(...(SCREEN_WORDS[id] ?? "").split(", "));
  else if (item.group === "todo") {
    if (ACTIVITIES.some((a) => a.id === id))
      for (const l of NATIVE_LANGS) out.push(translate(l, `act.${id}` as Key), translate(l, `act.pick.${id}` as Key));
  } else if (item.group === "sky") {
    const [kind, n = ""] = id.split("-");
    for (const l of NATIVE_LANGS) {
      if (kind === "graha") {
        const g = GRAHA_LORE.find((x) => x.id === n)?.id;
        if (g) out.push(NAMES.GRAHA[l][g], NAMES.HORA[l][g].split(" ")[0] ?? "");
      } else if (kind === "rashi") out.push(NAMES.RASHI[l][Number(n)] ?? "");
      else if (kind === "nakshatra") out.push(NAMES.NAKSHATRA[l][Number(n)] ?? "");
    }
  } else if (item.group === "festival") {
    const fid = FESTIVAL_ALIAS[id] ?? id;
    for (const l of NATIVE_LANGS) out.push(id === "eclipse" ? ECLIPSES[l] : (FESTIVAL_NAME[fid]?.[l] ?? ""));
  }
  return out.map(fold).filter(Boolean);
}

/** Title and one-liner of an item in a language; undefined leaves the English text. */
function display(item: FindItem, lang: Exclude<Lang, "en">): { title?: string; sub?: string } {
  const id = idOf(item);
  const t = (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars);
  switch (item.group) {
    case "screen": {
      const keys = SCREEN_KEYS[id];
      return keys ? { title: t(keys[0]), sub: t(keys[1]) } : {};
    }
    case "person": {
      // the English one-liner is "Showing now · <birth line>" or "Switch to <name> · <birth line>"
      const rest = item.sub?.includes(" · ") ? item.sub.slice(item.sub.indexOf(" · ")) : "";
      const now = item.sub?.startsWith("Showing now") === true;
      return { sub: `${now ? t("find.person.now") : t("find.person.switch", { name: item.title })}${rest}` };
    }
    case "todo":
      return ACTIVITIES.some((a) => a.id === id) ? { title: t(`act.${id}` as Key), sub: t(`act.pick.${id}` as Key) } : {};
    case "sky": {
      const [kind, n = ""] = id.split("-");
      if (kind === "graha") {
        const g = GRAHA_LORE.find((x) => x.id === n)?.id;
        return g ? { title: NAMES.GRAHA[lang][g], sub: `${t("find.sky.planet")} · ${item.title}` } : {};
      }
      const name = kind === "rashi" ? NAMES.RASHI[lang][Number(n)] : kind === "nakshatra" ? NAMES.NAKSHATRA[lang][Number(n)] : undefined;
      return name ? { title: name, sub: `${t(kind === "rashi" ? "find.sky.sign" : "find.sky.star")} · ${item.title}` } : {};
    }
    case "festival": {
      const fid = FESTIVAL_ALIAS[id] ?? id;
      const title = id === "eclipse" ? ECLIPSES[lang] : FESTIVAL_NAME[fid]?.[lang];
      return title ? { title, sub: FESTIVAL_NOTE[fid]?.[lang] ?? t("find.g.festival") } : {};
    }
    case "word":
      return { sub: t("find.word.sub") };
  }
}

/**
 * The index as the sheet uses it: native-script search keys on every item, and, outside English, the
 * title and one-liner in the reader's language (the translated title becomes the first name key).
 */
export function localiseIndex(items: readonly FindItem[], lang: Lang): FindItem[] {
  return items.map((item) => {
    const extra = nativeKeys(item).filter((k) => !item.keys.includes(k));
    if (lang === "en") return extra.length ? { ...item, keys: [...item.keys, ...extra] } : item;
    const d = display(item, lang);
    const title = d.title ?? item.title;
    const first = fold(title);
    const lead = first && first !== item.keys[0] ? [first] : [];
    const rest = [...item.keys, ...extra].filter((k) => !lead.includes(k));
    return { ...item, title, sub: d.sub ?? item.sub, keys: [...lead, ...rest], names: item.names + lead.length };
  });
}

/** The example questions and the "try instead" words, in the reader's language. */
export function findExamples(lang: Lang): { ask: string[]; tryInstead: string[] } {
  const t = (key: Key) => translate(lang, key);
  return {
    ask: [t("find.ex.1"), t("find.ex.2"), t("find.ex.3"), t("find.ex.4")],
    tryInstead: [t("find.try.1"), t("find.try.2"), t("find.try.3")],
  };
}
