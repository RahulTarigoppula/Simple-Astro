// The reasons "Pick a good day" gives for and against a day (engine/pickday.ts), in Telugu, Hindi and
// Tamil. The engine writes each reason as one English sentence from a small set of templates; they are
// matched here by the exact sentence or by its template. engine.test.ts drives the engine through every
// lunar day, weekday, star class, tārā, Moon house and flaw, and fails if any sentence is left unmatched.
import type { Lang } from "../core";
import { NAMES } from "../names";

type Native = Exclude<Lang, "en">;
type Three = Record<Native, string>;

const FIXED: Record<string, Three> = {
  "It is the new Moon, which tradition sets aside for beginnings.": {
    te: "ఈ రోజు అమావాస్య; కొత్త పనుల ప్రారంభానికి సంప్రదాయం దీన్ని పక్కన పెడుతుంది.",
    hi: "आज अमावस्या है; परंपरा इसे नई शुरुआत के लिए टालती है।",
    ta: "இன்று அமாவாசை; புதிய தொடக்கங்களுக்கு மரபு இதைத் தவிர்க்கிறது.",
  },
  'The lunar day is one of the "empty" days, which tradition sets aside for beginnings.': {
    te: "ఈ తిథి రిక్త తిథుల్లో ఒకటి; కొత్త పనుల ప్రారంభానికి సంప్రదాయం దీన్ని పక్కన పెడుతుంది.",
    hi: "यह तिथि रिक्ता तिथियों में से है; परंपरा इसे नई शुरुआत के लिए टालती है।",
    ta: "இந்தத் திதி ரிக்தா திதிகளில் ஒன்று; புதிய தொடக்கங்களுக்கு மரபு இதைத் தவிர்க்கிறது.",
  },
  "Counted from your birth star, the day's star is a kind one.": {
    te: "మీ జన్మ నక్షత్రం నుంచి లెక్కిస్తే, ఈ రోజు నక్షత్రం మీకు అనుకూలం (తారాబలం ఉంది).",
    hi: "आपके जन्म नक्षत्र से गिनने पर आज का नक्षत्र अनुकूल है (तारा बल है)।",
    ta: "உங்கள் ஜென்ம நட்சத்திரத்திலிருந்து எண்ணினால், இன்றைய நட்சத்திரம் உங்களுக்குச் சாதகம் (தாரா பலம் உள்ளது).",
  },
  "Counted from your birth star, the day's star is one of the three tradition sets aside.": {
    te: "మీ జన్మ నక్షత్రం నుంచి లెక్కిస్తే, ఈ రోజు నక్షత్రం సంప్రదాయం పక్కన పెట్టే మూడింటిలో ఒకటి.",
    hi: "आपके जन्म नक्षत्र से गिनने पर आज का नक्षत्र उन तीन में से है जिन्हें परंपरा टालती है।",
    ta: "உங்கள் ஜென்ம நட்சத்திரத்திலிருந்து எண்ணினால், இன்றைய நட்சத்திரம் மரபு தவிர்க்கும் மூன்றில் ஒன்று.",
  },
  "The Moon is in a supportive sign counted from your birth Moon sign.": {
    te: "మీ జన్మ రాశి నుంచి లెక్కిస్తే చంద్రుడు అనుకూలమైన రాశిలో ఉన్నాడు (చంద్రబలం ఉంది).",
    hi: "आपकी जन्म राशि से गिनने पर चंद्रमा अनुकूल राशि में है (चंद्र बल है)।",
    ta: "உங்கள் ஜென்ம ராசியிலிருந்து எண்ணினால் சந்திரன் சாதகமான ராசியில் உள்ளார் (சந்திர பலம் உள்ளது).",
  },
  "The Sun and Moon stand in a combination tradition avoids for beginnings.": {
    te: "సూర్యచంద్రులు ఉన్న యోగాన్ని (వ్యతీపాత లేదా వైధృతి) కొత్త ప్రారంభాలకు సంప్రదాయం వదిలేస్తుంది.",
    hi: "सूर्य और चंद्रमा ऐसे योग (व्यतीपात या वैधृति) में हैं जिसे परंपरा नई शुरुआत के लिए टालती है।",
    ta: "சூரியனும் சந்திரனும் இருக்கும் யோகத்தை (வியதீபாதம் அல்லது வைதிருதி) புதிய தொடக்கங்களுக்கு மரபு தவிர்க்கிறது.",
  },
  "The middle of the day falls in a half lunar day tradition avoids for beginnings.": {
    te: "మధ్యాహ్న సమయం విష్టి (భద్ర) కరణంలో పడుతోంది; కొత్త ప్రారంభాలకు సంప్రదాయం దీన్ని వదిలేస్తుంది.",
    hi: "दोपहर का समय विष्टि (भद्रा) करण में पड़ रहा है; परंपरा इसे नई शुरुआत के लिए टालती है।",
    ta: "நண்பகல் நேரம் விஷ்டி (பத்திரை) கரணத்தில் வருகிறது; புதிய தொடக்கங்களுக்கு மரபு இதைத் தவிர்க்கிறது.",
  },
  "Part of the daylight falls in a half lunar day tradition avoids for beginnings.": {
    te: "పగటిలో కొంత భాగం విష్టి (భద్ర) కరణంలో పడుతోంది; కొత్త ప్రారంభాలకు సంప్రదాయం దీన్ని వదిలేస్తుంది.",
    hi: "दिन का कुछ हिस्सा विष्टि (भद्रा) करण में पड़ रहा है; परंपरा इसे नई शुरुआत के लिए टालती है।",
    ta: "பகலின் ஒரு பகுதி விஷ்டி (பத்திரை) கரணத்தில் வருகிறது; புதிய தொடக்கங்களுக்கு மரபு இதைத் தவிர்க்கிறது.",
  },
};

/** The four tithi groups a day can be praised for, by the English word the engine uses. */
const TITHI_GROUP: Record<string, Three> = {
  joy: { te: "నంద (ఆనందం)", hi: "नंदा (आनंद)", ta: "நந்தா (மகிழ்ச்சி)" },
  "good fortune": { te: "భద్ర (శుభం)", hi: "भद्रा (मंगल)", ta: "பத்ரா (நலம்)" },
  success: { te: "జయ (విజయం)", hi: "जया (विजय)", ta: "ஜயா (வெற்றி)" },
  full: { te: "పూర్ణ (నిండుదనం)", hi: "पूर्णा (पूर्णता)", ta: "பூர்ணா (நிறைவு)" },
};
const TITHI_FIT: Record<Native, (group: string, well: boolean) => string> = {
  te: (g, well) => `ఈ తిథి ${g} తిథుల్లో ఒకటి; ఈ పనికి ${well ? "చాలా అనుకూలం" : "పరవాలేదు"}.`,
  hi: (g, well) => `यह तिथि ${g} तिथियों में से है; इस काम के लिए ${well ? "बहुत अनुकूल" : "ठीक"}।`,
  ta: (g, well) => `இந்தத் திதி ${g} திதிகளில் ஒன்று; இந்தக் காரியத்துக்கு ${well ? "மிகவும் ஏற்றது" : "பரவாயில்லை"}.`,
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAY_FIT: Record<Native, Record<string, (wd: string) => string>> = {
  te: {
    favours: (wd) => `${wd}: ఈ పనికి సంప్రదాయం మెచ్చే వారం.`,
    accepts: (wd) => `${wd}: ఈ పనికి సంప్రదాయం అంగీకరించే వారం.`,
    "sets aside": (wd) => `${wd}: ఈ పనికి సంప్రదాయం పక్కన పెట్టే వారం.`,
  },
  hi: {
    favours: (wd) => `${wd}: इस काम के लिए परंपरा में शुभ माना गया वार।`,
    accepts: (wd) => `${wd}: इस काम के लिए परंपरा में ठीक माना गया वार।`,
    "sets aside": (wd) => `${wd}: इस काम के लिए परंपरा में टाला गया वार।`,
  },
  ta: {
    favours: (wd) => `${wd}: இந்தக் காரியத்துக்கு மரபு விரும்பும் கிழமை.`,
    accepts: (wd) => `${wd}: இந்தக் காரியத்துக்கு மரபு ஏற்கும் கிழமை.`,
    "sets aside": (wd) => `${wd}: இந்தக் காரியத்துக்கு மரபு தவிர்க்கும் கிழமை.`,
  },
};

/** "The Moon is in …": what the engine says of the class of the day's star, for and against. */
const STAR: Record<string, Three> = {
  "a steady star, good for what is meant to last": {
    te: "చంద్రుడు స్థిర నక్షత్రంలో ఉన్నాడు; చిరకాలం నిలవాల్సిన పనులకు మంచిది.",
    hi: "चंद्रमा स्थिर नक्षत्र में है; टिकाऊ कामों के लिए अच्छा।",
    ta: "சந்திரன் ஸ்திர நட்சத்திரத்தில் உள்ளார்; நீடித்து நிற்க வேண்டிய காரியங்களுக்கு நல்லது.",
  },
  "a moving star, good for journeys and change": {
    te: "చంద్రుడు చర నక్షత్రంలో ఉన్నాడు; ప్రయాణాలకు, మార్పులకు మంచిది.",
    hi: "चंद्रमा चर नक्षत्र में है; यात्रा और बदलाव के लिए अच्छा।",
    ta: "சந்திரன் சர நட்சத்திரத்தில் உள்ளார்; பயணத்துக்கும் மாற்றத்துக்கும் நல்லது.",
  },
  "a light, quick star, good for starting, learning and errands": {
    te: "చంద్రుడు లఘు నక్షత్రంలో ఉన్నాడు; ప్రారంభాలకు, నేర్చుకోవడానికి, చిన్న పనులకు మంచిది.",
    hi: "चंद्रमा लघु नक्षत्र में है; शुरुआत, सीखने और छोटे कामों के लिए अच्छा।",
    ta: "சந்திரன் லகு நட்சத்திரத்தில் உள்ளார்; தொடக்கத்துக்கும் கற்பதற்கும் சிறு வேலைகளுக்கும் நல்லது.",
  },
  "a gentle star, good for friendship, art and gatherings": {
    te: "చంద్రుడు మృదు నక్షత్రంలో ఉన్నాడు; స్నేహానికి, కళలకు, వేడుకలకు మంచిది.",
    hi: "चंद्रमा मृदु नक्षत्र में है; मित्रता, कला और मेल-मिलाप के लिए अच्छा।",
    ta: "சந்திரன் மிருது நட்சத்திரத்தில் உள்ளார்; நட்புக்கும் கலைக்கும் கூடுகைகளுக்கும் நல்லது.",
  },
  "a mixed star": { te: "చంద్రుడు మిశ్ర నక్షత్రంలో ఉన్నాడు.", hi: "चंद्रमा मिश्र नक्षत्र में है।", ta: "சந்திரன் மிச்ர நட்சத்திரத்தில் உள்ளார்." },
  "a fierce star": { te: "చంద్రుడు ఉగ్ర నక్షత్రంలో ఉన్నాడు.", hi: "चंद्रमा उग्र नक्षत्र में है।", ta: "சந்திரன் உக்கிர நட்சத்திரத்தில் உள்ளார்." },
  "a sharp star": { te: "చంద్రుడు తీక్ష్ణ నక్షత్రంలో ఉన్నాడు.", hi: "चंद्रमा तीक्ष्ण नक्षत्र में है।", ta: "சந்திரன் தீக்ஷ்ண நட்சத்திரத்தில் உள்ளார்." },
  "a steady star, which suits staying more than going": {
    te: "చంద్రుడు స్థిర నక్షత్రంలో ఉన్నాడు; ఇది కదలడం కన్నా నిలిచి ఉండటానికే అనుకూలం.",
    hi: "चंद्रमा स्थिर नक्षत्र में है; यह जाने से ज़्यादा ठहरने के लिए अनुकूल है।",
    ta: "சந்திரன் ஸ்திர நட்சத்திரத்தில் உள்ளார்; இது புறப்படுவதை விடத் தங்குவதற்கே ஏற்றது.",
  },
  "a moving star, which suits going more than settling": {
    te: "చంద్రుడు చర నక్షత్రంలో ఉన్నాడు; ఇది స్థిరపడటం కన్నా కదలడానికే అనుకూలం.",
    hi: "चंद्रमा चर नक्षत्र में है; यह बसने से ज़्यादा चलने के लिए अनुकूल है।",
    ta: "சந்திரன் சர நட்சத்திரத்தில் உள்ளார்; இது நிலைபெறுவதை விடப் புறப்படுவதற்கே ஏற்றது.",
  },
  "a light, quick star, better for short tasks than for this": {
    te: "చంద్రుడు లఘు నక్షత్రంలో ఉన్నాడు; ఇది ఈ పని కన్నా చిన్న పనులకే మేలు.",
    hi: "चंद्रमा लघु नक्षत्र में है; यह इस काम से ज़्यादा छोटे कामों के लिए ठीक है।",
    ta: "சந்திரன் லகு நட்சத்திரத்தில் உள்ளார்; இது இந்தக் காரியத்தை விடச் சிறு வேலைகளுக்கே ஏற்றது.",
  },
  "a gentle star, better for quiet things than for this": {
    te: "చంద్రుడు మృదు నక్షత్రంలో ఉన్నాడు; ఇది ఈ పని కన్నా ప్రశాంతమైన పనులకే మేలు.",
    hi: "चंद्रमा मृदु नक्षत्र में है; यह इस काम से ज़्यादा शांत कामों के लिए ठीक है।",
    ta: "சந்திரன் மிருது நட்சத்திரத்தில் உள்ளார்; இது இந்தக் காரியத்தை விட அமைதியான வேலைகளுக்கே ஏற்றது.",
  },
  "a mixed star, which tradition keeps for routine work": {
    te: "చంద్రుడు మిశ్ర నక్షత్రంలో ఉన్నాడు; సంప్రదాయం దీన్ని రోజువారీ పనులకే ఉంచుతుంది.",
    hi: "चंद्रमा मिश्र नक्षत्र में है; परंपरा इसे रोज़ के कामों के लिए रखती है।",
    ta: "சந்திரன் மிச்ர நட்சத்திரத்தில் உள்ளார்; மரபு இதை அன்றாட வேலைகளுக்கே வைக்கிறது.",
  },
  "a fierce star, which tradition keeps for hard tasks, not glad beginnings": {
    te: "చంద్రుడు ఉగ్ర నక్షత్రంలో ఉన్నాడు; సంప్రదాయం దీన్ని కఠినమైన పనులకే ఉంచుతుంది, శుభారంభాలకు కాదు.",
    hi: "चंद्रमा उग्र नक्षत्र में है; परंपरा इसे कठिन कामों के लिए रखती है, शुभ आरंभ के लिए नहीं।",
    ta: "சந்திரன் உக்கிர நட்சத்திரத்தில் உள்ளார்; மரபு இதைக் கடினமான வேலைகளுக்கே வைக்கிறது, சுப தொடக்கங்களுக்கு அல்ல.",
  },
  "a sharp star, which tradition keeps for hard tasks, not glad beginnings": {
    te: "చంద్రుడు తీక్ష్ణ నక్షత్రంలో ఉన్నాడు; సంప్రదాయం దీన్ని కఠినమైన పనులకే ఉంచుతుంది, శుభారంభాలకు కాదు.",
    hi: "चंद्रमा तीक्ष्ण नक्षत्र में है; परंपरा इसे कठिन कामों के लिए रखती है, शुभ आरंभ के लिए नहीं।",
    ta: "சந்திரன் தீக்ஷ்ண நட்சத்திரத்தில் உள்ளார்; மரபு இதைக் கடினமான வேலைகளுக்கே வைக்கிறது, சுப தொடக்கங்களுக்கு அல்ல.",
  },
};

const CANDRA_AWAY: Record<Native, (n: string) => string> = {
  te: (n) => `మీ జన్మ రాశి నుంచి చంద్రుడు ${n}వ రాశిలో ఉన్నాడు; సంప్రదాయం దీన్ని పక్కన పెడుతుంది.`,
  hi: (n) => `आपकी जन्म राशि से चंद्रमा ${n}वीं राशि में है; परंपरा इसे टालती है।`,
  ta: (n) => `உங்கள் ஜென்ம ராசியிலிருந்து சந்திரன் ${n}-ஆம் ராசியில் உள்ளார்; மரபு இதைத் தவிர்க்கிறது.`,
};

/**
 * One reason as the engine wrote it, in the reader's language. Null when the sentence is not one of
 * the engine's templates: the caller then shows the English sentence whole.
 */
export function pickReasonL(lang: Lang, text: string): string | null {
  if (lang === "en") return null;
  const fixed = FIXED[text];
  if (fixed) return fixed[lang];

  let m = /^The lunar day is one of the "([a-z ]+)" days, (well suited to this|fair for this)\.$/.exec(text);
  if (m) {
    const group = TITHI_GROUP[m[1] ?? ""];
    return group ? TITHI_FIT[lang](group[lang], m[2] === "well suited to this") : null;
  }
  m = /^(\w+) is a weekday tradition (favours|accepts|sets aside) for this\.$/.exec(text);
  if (m) {
    const wd = NAMES.WEEKDAY[lang][WEEKDAYS.indexOf(m[1] ?? "")];
    const make = WEEKDAY_FIT[lang][m[2] ?? ""];
    return wd && make ? make(wd) : null;
  }
  m = /^The Moon is in the (\d+)(?:st|nd|rd|th) sign from your birth Moon sign, which tradition sets aside\.$/.exec(text);
  if (m) return CANDRA_AWAY[lang](m[1] ?? "");
  m = /^The Moon is in (.+)\.$/.exec(text);
  if (m) return STAR[m[1] ?? ""]?.[lang] ?? null;
  return null;
}
