// The day's engine-made words in Telugu, Hindi and Tamil. The engine's own output is English and its
// tests pin it, so nothing is changed there: this is a presentation map. Where the engine hands over
// structure (an area id, a weekday lord, a forecast's tone and lines) the sentence is rebuilt from the
// structure; the "good for" and "go easy on" items are plain strings, so they are looked up by the
// exact English phrase, through the engine's own AREAS table. engine.test.ts walks every table and
// fails when a phrase the engine can produce has no translation.
import type { Forecast } from "../../engine/forecast";
import { AREAS, type AreaId } from "../../engine/personal";
import type { GrahaId } from "../../engine/types";
import type { Lang } from "../core";
import { NAMES } from "../names";

type Native = Exclude<Lang, "en">;
type Three = Record<Native, string>;

export const GOOD_FOR: Record<AreaId, Three> = {
  career: {
    te: "ఆలోచనలు చెప్పడం, ముఖ్యమైన సమావేశాలు, పెద్ద పనులు పూర్తిచేయడం",
    hi: "अपने विचार रखना, ज़रूरी बैठकें, बड़े काम पूरे करना",
    ta: "யோசனைகளை முன்வைப்பது, முக்கியக் கூட்டங்கள், பெரிய வேலைகளை முடிப்பது",
  },
  money: { te: "పొదుపు ప్రణాళిక, న్యాయమైన బేరసారాలు", hi: "बचत की योजना, ईमानदार मोल-भाव", ta: "சேமிப்புத் திட்டம், நியாயமான பேரம்" },
  love: {
    te: "మనసు విప్పి మాట్లాడుకోవడం, ఇష్టమైన వారితో సమయం గడపడం",
    hi: "मन की बात करना, अपनों के साथ समय बिताना",
    ta: "மனம் விட்டுப் பேசுவது, அன்பானவருடன் நேரம் செலவிடுவது",
  },
  health: { te: "వ్యాయామం, కొత్త దినచర్య", hi: "व्यायाम, नई दिनचर्या", ta: "உடற்பயிற்சி, புதிய தினசரி பழக்கம்" },
  mind: {
    te: "డైరీ రాయడం, కొత్తది నేర్చుకోవడం, ప్రశాంతంగా నడక",
    hi: "डायरी लिखना, कुछ सीखना, शांत सैर",
    ta: "நாட்குறிப்பு எழுதுவது, கற்றுக்கொள்வது, அமைதியான நடை",
  },
  home: { te: "కుటుంబంతో సమయం, ఇల్లు సర్దుకోవడం", hi: "परिवार के साथ समय, घर सँवारना", ta: "குடும்பத்துடன் நேரம், வீட்டை ஒழுங்குபடுத்துவது" },
  luck: {
    te: "చదువు, ప్రయాణ ప్రణాళికలు, పెద్దల సలహా అడగడం",
    hi: "पढ़ाई, यात्रा की योजना, बड़ों से सलाह",
    ta: "படிப்பு, பயணத் திட்டங்கள், பெரியவர்களிடம் ஆலோசனை",
  },
};

export const EASY_ON: Record<AreaId, Three> = {
  career: {
    te: "పై అధికారితో వాదన, గడువుల కోసం హడావుడి",
    hi: "अफ़सर से बहस, काम की जल्दबाज़ी",
    ta: "மேலதிகாரியுடன் வாக்குவாதம், கெடுவுக்காக அவசரப்படுவது",
  },
  money: {
    te: "తొందరపడి కొనడం, అప్పు ఇవ్వడం, పెద్ద సాహసాలు",
    hi: "बिना सोचे ख़रीदारी, उधार देना या बड़ा जोखिम",
    ta: "யோசிக்காமல் வாங்குவது, கடன் கொடுப்பது, பெரிய துணிச்சல் முயற்சிகள்",
  },
  love: { te: "చిన్న విషయాలను పెద్దవి చేసుకోవడం", hi: "छोटी बातों को बड़ा बना लेना", ta: "சிறு விஷயங்களைப் பெரிதுபடுத்துவது" },
  health: { te: "అతిగా పని చేయడం, నిద్ర మానుకోవడం", hi: "ज़्यादा काम और नींद की कमी", ta: "அளவுக்கு மீறிய வேலை, தூக்கத்தைத் தவிர்ப்பது" },
  mind: { te: "రాత్రి పొద్దుపోయాక అతిగా ఆలోచించడం", hi: "देर रात ज़्यादा सोच-विचार", ta: "இரவு நேரத்தில் அதிகம் யோசிப்பது" },
  home: { te: "పాత కుటుంబ తగాదాలు", hi: "पुराने पारिवारिक झगड़े", ta: "பழைய குடும்பச் சண்டைகள்" },
  luck: {
    te: "అదృష్టం ఎప్పుడూ తోడుంటుందని అనుకోవడం",
    hi: "भाग्य के भरोसे बैठ जाना",
    ta: "அதிர்ஷ்டம் எப்போதும் கைகொடுக்கும் என்று நினைப்பது",
  },
};

/** A "good for" or "go easy on" item as the engine wrote it, in the reader's language (English when unknown). */
export function guideItem(lang: Lang, text: string): string {
  if (lang === "en") return text;
  for (const a of AREAS) {
    if (a.good === text) return GOOD_FOR[a.id][lang];
    if (a.easy === text) return EASY_ON[a.id][lang];
  }
  return text;
}

/** The colour tradition gives the weekday, by the weekday's lord. */
export const DAY_COLOUR: Record<GrahaId, Three> = {
  SU: { te: "ఎరుపు లేదా నారింజ", hi: "लाल या नारंगी", ta: "சிவப்பு அல்லது ஆரஞ்சு" },
  MO: { te: "తెలుపు లేదా వెండి రంగు", hi: "सफ़ेद या चाँदी जैसा", ta: "வெள்ளை அல்லது வெள்ளி நிறம்" },
  MA: { te: "ఎరుపు", hi: "लाल", ta: "சிவப்பு" },
  ME: { te: "ఆకుపచ్చ", hi: "हरा", ta: "பச்சை" },
  JU: { te: "పసుపు", hi: "पीला", ta: "மஞ்சள்" },
  VE: { te: "తెలుపు లేదా లేత రంగులు", hi: "सफ़ेद या हल्के रंग", ta: "வெள்ளை அல்லது வெளிர் நிறங்கள்" },
  SA: { te: "ముదురు నీలం లేదా నలుపు", hi: "गहरा नीला या काला", ta: "அடர் நீலம் அல்லது கருப்பு" },
  RA: { te: "బూడిద రంగు", hi: "स्लेटी", ta: "சாம்பல் நிறம்" },
  KE: { te: "రంగురంగులు", hi: "रंग-बिरंगा", ta: "பல வண்ணம்" },
};
export const dayColour = (lang: Lang, lord: GrahaId, fallback: string): string => (lang === "en" ? fallback : DAY_COLOUR[lord][lang]);

// ─── the forecast headline ──────────────────────────────────────────────────
// English: `${base} ${Planet} helps with ${area}; ${Planet} asks for care with ${area}.`
// The base is one of four sentences per period (by tone); the two clauses name the first favourable
// and the first unfavourable line. All of it is in the Forecast object, so it is rebuilt, not parsed.

/** The four sentences of a day, by tone. Other periods are not on a translated screen yet. */
export const DAY_BASE: Record<Forecast["tone"], Three> = {
  bright: {
    te: "అనుకూలమైన రోజు. కొత్త పనులు మొదలుపెట్టడానికి, మనుషులను కలవడానికి మంచిది.",
    hi: "अनुकूल दिन। नए काम शुरू करने और लोगों से मिलने के लिए अच्छा।",
    ta: "சாதகமான நாள். புதிய காரியங்களைத் தொடங்கவும் மனிதர்களைச் சந்திக்கவும் நல்லது.",
  },
  steady: {
    te: "నిలకడైన రోజు: పనులు మామూలుగా సాగుతాయి, దేన్నీ బలవంతం చేయవద్దు.",
    hi: "ठहरा हुआ दिन: काम सामान्य गति से चलेगा, किसी बात में ज़ोर न लगाएँ।",
    ta: "நிலையான நாள்: வேலைகள் வழக்கம்போல் நடக்கும்; எதையும் வற்புறுத்த வேண்டாம்.",
  },
  mixed: {
    te: "మిశ్రమమైన రోజు. ప్రణాళికలు తేలిగ్గా ఉంచుకుని, ఓపిక పట్టండి.",
    hi: "मिला-जुला दिन। योजनाएँ सरल रखें और धीरज रखें।",
    ta: "கலவையான நாள். திட்டங்களை எளிமையாக வைத்துப் பொறுமையாக இருங்கள்.",
  },
  testing: {
    te: "సంప్రదాయం ప్రకారం నిదానంగా గడపాల్సిన రోజు. కొత్తవి మొదలుపెట్టడం కన్నా పాత పనులు పూర్తిచేయండి.",
    hi: "परंपरा के अनुसार शांत रहने का दिन। नया शुरू करने के बजाय पुराने काम पूरे करें।",
    ta: "மரபுப்படி அமைதியாக இருக்க வேண்டிய நாள். புதியதைத் தொடங்குவதை விடப் பழைய வேலைகளை முடியுங்கள்.",
  },
};

/** What each house from the Moon touches, 1..12, as a list of nouns that a postposition can follow. */
export const HOUSE_AREA_L: Record<Native, readonly string[]> = {
  te: [
    "",
    "మీ ఆరోగ్యం, మనసు",
    "డబ్బు, కుటుంబం, మాట",
    "ధైర్యం, తోబుట్టువులు, చిన్న ప్రయాణాలు",
    "ఇల్లు, తల్లి, మనశ్శాంతి",
    "పిల్లలు, సృజన, ప్రేమ",
    "ఆరోగ్యం, పని, పోటీదారులు, అప్పులు",
    "జీవిత భాగస్వామి, వివాహం, వ్యవహారాలు",
    "ఆకస్మిక మార్పులు, దాగి ఉన్న సంగతులు",
    "అదృష్టం, గురువులు, నమ్మకం, దూర ప్రయాణాలు",
    "ఉద్యోగం, హోదా, పేరు ప్రతిష్ఠ",
    "లాభాలు, స్నేహితులు, ఆశలు",
    "ఖర్చులు, నిద్ర, విశ్రాంతి",
  ],
  hi: [
    "",
    "अपनी सेहत और मन",
    "धन, परिवार और वाणी",
    "साहस, भाई-बहन और छोटी यात्राओं",
    "घर, माता और मन की शांति",
    "संतान, रचनात्मकता और प्रेम",
    "सेहत, काम, प्रतिद्वंद्वियों और कर्ज़",
    "जीवनसाथी, विवाह और लेन-देन",
    "अचानक बदलाव और छिपी बातों",
    "भाग्य, गुरु, आस्था और लंबी यात्राओं",
    "काम-काज, पद और प्रतिष्ठा",
    "लाभ, मित्रों और आशाओं",
    "ख़र्च, नींद और एकांत",
  ],
  ta: [
    "",
    "உங்கள் உடல்நலம், மனநிலை",
    "பணம், குடும்பம், பேச்சு",
    "தைரியம், உடன்பிறந்தோர், சிறு பயணங்கள்",
    "வீடு, தாய், மன அமைதி",
    "பிள்ளைகள், படைப்பாற்றல், காதல்",
    "உடல்நலம், வேலை, போட்டியாளர்கள், கடன்",
    "வாழ்க்கைத் துணை, திருமணம், கொடுக்கல் வாங்கல்",
    "திடீர் மாற்றங்கள், மறைந்திருக்கும் விஷயங்கள்",
    "அதிர்ஷ்டம், குருமார், நம்பிக்கை, நீண்ட பயணங்கள்",
    "தொழில், அந்தஸ்து, நற்பெயர்",
    "லாபம், நண்பர்கள், எதிர்பார்ப்புகள்",
    "செலவுகள், தூக்கம், ஓய்வு",
  ],
};

const HELP: Record<Native, (planet: string, area: string) => string> = {
  te: (p, a) => `${a} విషయాల్లో ${p} తోడుగా ఉన్నాడు`,
  hi: (p, a) => `${a} के मामलों में ${p} साथ दे रहा है`,
  ta: (p, a) => `${a} விஷயங்களில் ${p} துணை நிற்கிறார்`,
};
const CARE: Record<Native, (planet: string, area: string) => string> = {
  te: (p, a) => `${a} విషయాల్లో ${p} జాగ్రత్త కోరుతున్నాడు`,
  hi: (p, a) => `${a} के मामलों में ${p} सावधानी चाहता है`,
  ta: (p, a) => `${a} விஷயங்களில் ${p} கவனம் கேட்கிறார்`,
};
const STOP: Record<Native, string> = { te: ".", hi: "।", ta: "." };

/**
 * A forecast's headline in the reader's language, rebuilt from its tone and lines. Null when it
 * cannot be rebuilt (a period other than the day, a house outside 1..12): the caller then shows the
 * engine's English sentence whole, never a mix.
 */
export function headlineL(lang: Lang, f: Pick<Forecast, "period" | "tone" | "lines">): string | null {
  if (lang === "en" || f.period !== "day") return null;
  const base = DAY_BASE[f.tone]?.[lang];
  if (!base) return null;
  const help = f.lines.find((l) => l.favourable);
  const care = f.lines.find((l) => !l.favourable);
  const bits: string[] = [];
  for (const [line, make] of [
    [help, HELP[lang]],
    [care, CARE[lang]],
  ] as const) {
    if (!line) continue;
    const area = HOUSE_AREA_L[lang][line.house];
    const planet = NAMES.GRAHA[lang][line.graha];
    if (!area || !planet) return null;
    bits.push(make(planet, area));
  }
  return bits.length ? `${base} ${bits.join("; ")}${STOP[lang]}` : base;
}
