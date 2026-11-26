// The classical names in each script: signs, stars, lunar days, yogas, karaṇas, months, weekdays,
// planets. Names only, no rules. Telugu and Tamil signs and stars are the same names that
// src/data/regional.ts spells in Latin letters (Mesham = మేషం, Thiruvonam = திருவோணம்); Hindi reuses the
// Devanagari tables the almanac already had. In English every function hands back the name it was given.
import { NAKSHATRA_DEV, SIGN_DEV, SIGN_NAMES, TITHI_DEV, VARA_DEV } from "../data/tables/names";
import type { ChoghadiyaName, GrahaId } from "../engine/types";
import type { Lang } from "./core";

type Native = Exclude<Lang, "en">;

const RASHI: Record<Native, readonly string[]> = {
  te: ["మేషం", "వృషభం", "మిథునం", "కర్కాటకం", "సింహం", "కన్య", "తుల", "వృశ్చికం", "ధనుస్సు", "మకరం", "కుంభం", "మీనం"],
  ta: ["மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி", "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"],
  hi: SIGN_DEV,
};

const NAKSHATRA: Record<Native, readonly string[]> = {
  te: [
    "అశ్విని",
    "భరణి",
    "కృత్తిక",
    "రోహిణి",
    "మృగశిర",
    "ఆరుద్ర",
    "పునర్వసు",
    "పుష్యమి",
    "ఆశ్లేష",
    "మఖ",
    "పుబ్బ",
    "ఉత్తర",
    "హస్త",
    "చిత్త",
    "స్వాతి",
    "విశాఖ",
    "అనూరాధ",
    "జ్యేష్ఠ",
    "మూల",
    "పూర్వాషాఢ",
    "ఉత్తరాషాఢ",
    "శ్రవణం",
    "ధనిష్ఠ",
    "శతభిషం",
    "పూర్వాభాద్ర",
    "ఉత్తరాభాద్ర",
    "రేవతి",
  ],
  ta: [
    "அஸ்வினி",
    "பரணி",
    "கார்த்திகை",
    "ரோகிணி",
    "மிருகசீரிடம்",
    "திருவாதிரை",
    "புனர்பூசம்",
    "பூசம்",
    "ஆயில்யம்",
    "மகம்",
    "பூரம்",
    "உத்திரம்",
    "அஸ்தம்",
    "சித்திரை",
    "சுவாதி",
    "விசாகம்",
    "அனுஷம்",
    "கேட்டை",
    "மூலம்",
    "பூராடம்",
    "உத்திராடம்",
    "திருவோணம்",
    "அவிட்டம்",
    "சதயம்",
    "பூரட்டாதி",
    "உத்திரட்டாதி",
    "ரேவதி",
  ],
  hi: NAKSHATRA_DEV,
};

/** The fifteen lunar days of a fortnight; the fifteenth is the full moon. */
const TITHI: Record<Native, readonly string[]> = {
  te: ["పాడ్యమి", "విదియ", "తదియ", "చవితి", "పంచమి", "షష్ఠి", "సప్తమి", "అష్టమి", "నవమి", "దశమి", "ఏకాదశి", "ద్వాదశి", "త్రయోదశి", "చతుర్దశి", "పౌర్ణమి"],
  ta: [
    "பிரதமை",
    "துவிதியை",
    "திருதியை",
    "சதுர்த்தி",
    "பஞ்சமி",
    "சஷ்டி",
    "சப்தமி",
    "அஷ்டமி",
    "நவமி",
    "தசமி",
    "ஏகாதசி",
    "துவாதசி",
    "திரயோதசி",
    "சதுர்த்தசி",
    "பௌர்ணமி",
  ],
  hi: TITHI_DEV,
};
/** [bright fortnight, dark fortnight, new moon]. Telugu almanacs print శుద్ధ and బహుళ; Tamil ones வளர்பிறை and தேய்பிறை. */
const PAKSHA: Record<Native, readonly [string, string, string]> = {
  te: ["శుద్ధ", "బహుళ", "అమావాస్య"],
  ta: ["வளர்பிறை", "தேய்பிறை", "அமாவாசை"],
  hi: ["शुक्ल", "कृष्ण", "अमावस्या"],
};

const WEEKDAY: Record<Native, readonly string[]> = {
  te: ["ఆదివారం", "సోమవారం", "మంగళవారం", "బుధవారం", "గురువారం", "శుక్రవారం", "శనివారం"],
  ta: ["ஞாயிற்றுக்கிழமை", "திங்கட்கிழமை", "செவ்வாய்க்கிழமை", "புதன்கிழமை", "வியாழக்கிழமை", "வெள்ளிக்கிழமை", "சனிக்கிழமை"],
  hi: VARA_DEV,
};
/** Two or three letters for the head of a month grid. */
const WEEKDAY_SHORT: Record<Native, readonly string[]> = {
  te: ["ఆది", "సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని"],
  ta: ["ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"],
  hi: ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"],
};

const YOGA: Record<Native, readonly string[]> = {
  te: [
    "విష్కంభ",
    "ప్రీతి",
    "ఆయుష్మాన్",
    "సౌభాగ్య",
    "శోభన",
    "అతిగండ",
    "సుకర్మ",
    "ధృతి",
    "శూల",
    "గండ",
    "వృద్ధి",
    "ధ్రువ",
    "వ్యాఘాత",
    "హర్షణ",
    "వజ్ర",
    "సిద్ధి",
    "వ్యతీపాత",
    "వరీయాన్",
    "పరిఘ",
    "శివ",
    "సిద్ధ",
    "సాధ్య",
    "శుభ",
    "శుక్ల",
    "బ్రహ్మ",
    "ఇంద్ర",
    "వైధృతి",
  ],
  ta: [
    "விஷ்கம்பம்",
    "ப்ரீதி",
    "ஆயுஷ்மான்",
    "சௌபாக்கியம்",
    "சோபனம்",
    "அதிகண்டம்",
    "சுகர்மம்",
    "திருதி",
    "சூலம்",
    "கண்டம்",
    "விருத்தி",
    "துருவம்",
    "வியாகாதம்",
    "ஹர்ஷணம்",
    "வஜ்ரம்",
    "சித்தி",
    "வியதீபாதம்",
    "வரீயான்",
    "பரிகம்",
    "சிவம்",
    "சித்தம்",
    "சாத்தியம்",
    "சுபம்",
    "சுப்பிரம்",
    "பிராம்யம்",
    "ஐந்திரம்",
    "வைதிருதி",
  ],
  hi: [
    "विष्कम्भ",
    "प्रीति",
    "आयुष्मान्",
    "सौभाग्य",
    "शोभन",
    "अतिगण्ड",
    "सुकर्मा",
    "धृति",
    "शूल",
    "गण्ड",
    "वृद्धि",
    "ध्रुव",
    "व्याघात",
    "हर्षण",
    "वज्र",
    "सिद्धि",
    "व्यतीपात",
    "वरीयान्",
    "परिघ",
    "शिव",
    "सिद्ध",
    "साध्य",
    "शुभ",
    "शुक्ल",
    "ब्रह्म",
    "इन्द्र",
    "वैधृति",
  ],
};

/** By the engine's own Latin name, so no index arithmetic is repeated here. */
const KARANA: Record<string, Record<Native, string>> = {
  Bava: { te: "బవ", ta: "பவம்", hi: "बव" },
  Bālava: { te: "బాలవ", ta: "பாலவம்", hi: "बालव" },
  Kaulava: { te: "కౌలవ", ta: "கௌலவம்", hi: "कौलव" },
  Taitila: { te: "తైతిల", ta: "தைதுலம்", hi: "तैतिल" },
  Gara: { te: "గరజి", ta: "கரசை", hi: "गर" },
  Vaṇija: { te: "వణిజ", ta: "வணிசை", hi: "वणिज" },
  Viṣṭi: { te: "విష్టి (భద్ర)", ta: "பத்திரை (விஷ்டி)", hi: "विष्टि (भद्रा)" },
  Kiṃstughna: { te: "కింస్తుఘ్న", ta: "கிம்ஸ்துக்னம்", hi: "किंस्तुघ्न" },
  Śakuni: { te: "శకుని", ta: "சகுனி", hi: "शकुनि" },
  Catuṣpāda: { te: "చతుష్పాద", ta: "சதுஷ்பாதம்", hi: "चतुष्पद" },
  Nāga: { te: "నాగ", ta: "நாகவம்", hi: "नाग" },
};

/** The lunar months, Caitra first. */
const MASA_LATIN = [
  "Caitra",
  "Vaiśākha",
  "Jyeṣṭha",
  "Āṣāḍha",
  "Śrāvaṇa",
  "Bhādrapada",
  "Āśvina",
  "Kārttika",
  "Mārgaśīrṣa",
  "Pauṣa",
  "Māgha",
  "Phālguna",
] as const;
const MASA: Record<Native, readonly string[]> = {
  te: ["చైత్రం", "వైశాఖం", "జ్యేష్ఠం", "ఆషాఢం", "శ్రావణం", "భాద్రపదం", "ఆశ్వయుజం", "కార్తీకం", "మార్గశిరం", "పుష్యం", "మాఘం", "ఫాల్గుణం"],
  ta: ["சைத்ரம்", "வைசாகம்", "ஜேஷ்டம்", "ஆஷாடம்", "சிராவணம்", "பாத்ரபதம்", "ஆஸ்வினம்", "கார்த்திகம்", "மார்கசிரம்", "புஷ்யம்", "மாகம்", "பால்குனம்"],
  hi: ["चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ़", "श्रावण", "भाद्रपद", "आश्विन", "कार्तिक", "मार्गशीर्ष", "पौष", "माघ", "फाल्गुन"],
};

const RITU_LATIN = ["Vasanta", "Grīṣma", "Varṣā", "Śarad", "Hemanta", "Śiśira"] as const;
const RITU: Record<Native, readonly string[]> = {
  te: ["వసంత ఋతువు", "గ్రీష్మ ఋతువు", "వర్ష ఋతువు", "శరదృతువు", "హేమంత ఋతువు", "శిశిర ఋతువు"],
  ta: ["வசந்த காலம்", "கோடை காலம்", "மழைக் காலம்", "சரத் காலம்", "முன்பனிக் காலம்", "பின்பனிக் காலம்"],
  hi: ["वसंत ऋतु", "ग्रीष्म ऋतु", "वर्षा ऋतु", "शरद ऋतु", "हेमंत ऋतु", "शिशिर ऋतु"],
};
const AYANA: Record<Native, readonly [string, string]> = {
  te: ["ఉత్తరాయణం", "దక్షిణాయనం"],
  ta: ["உத்தராயணம்", "தட்சிணாயனம்"],
  hi: ["उत्तरायण", "दक्षिणायन"],
};

/** The planets as they are named in a sentence. */
const GRAHA: Record<Native, Record<GrahaId, string>> = {
  te: { SU: "సూర్యుడు", MO: "చంద్రుడు", MA: "కుజుడు", ME: "బుధుడు", JU: "గురుడు", VE: "శుక్రుడు", SA: "శని", RA: "రాహువు", KE: "కేతువు" },
  ta: { SU: "சூரியன்", MO: "சந்திரன்", MA: "செவ்வாய்", ME: "புதன்", JU: "குரு", VE: "சுக்கிரன்", SA: "சனி", RA: "ராகு", KE: "கேது" },
  hi: { SU: "सूर्य", MO: "चंद्रमा", MA: "मंगल", ME: "बुध", JU: "गुरु", VE: "शुक्र", SA: "शनि", RA: "राहु", KE: "केतु" },
};
/** A planet's hour (horā), as almanacs in each language print it. */
const HORA: Record<Native, Record<GrahaId, string>> = {
  te: {
    SU: "సూర్య హోర",
    MO: "చంద్ర హోర",
    MA: "కుజ హోర",
    ME: "బుధ హోర",
    JU: "గురు హోర",
    VE: "శుక్ర హోర",
    SA: "శని హోర",
    RA: "రాహు హోర",
    KE: "కేతు హోర",
  },
  ta: {
    SU: "சூரிய ஓரை",
    MO: "சந்திர ஓரை",
    MA: "செவ்வாய் ஓரை",
    ME: "புதன் ஓரை",
    JU: "குரு ஓரை",
    VE: "சுக்கிர ஓரை",
    SA: "சனி ஓரை",
    RA: "ராகு ஓரை",
    KE: "கேது ஓரை",
  },
  hi: {
    SU: "सूर्य की होरा",
    MO: "चंद्र की होरा",
    MA: "मंगल की होरा",
    ME: "बुध की होरा",
    JU: "गुरु की होरा",
    VE: "शुक्र की होरा",
    SA: "शनि की होरा",
    RA: "राहु की होरा",
    KE: "केतु की होरा",
  },
};

const CHOGHADIYA: Record<ChoghadiyaName, Record<Native, string>> = {
  Udvega: { te: "ఉద్వేగ", ta: "உத்வேகம்", hi: "उद्वेग" },
  Cara: { te: "చర", ta: "சரம்", hi: "चर" },
  Lābha: { te: "లాభ", ta: "லாபம்", hi: "लाभ" },
  Amṛta: { te: "అమృత", ta: "அமிர்தம்", hi: "अमृत" },
  Kāla: { te: "కాల", ta: "காலம்", hi: "काल" },
  Śubha: { te: "శుభ", ta: "சுபம்", hi: "शुभ" },
  Roga: { te: "రోగ", ta: "ரோகம்", hi: "रोग" },
};

/** The tables as they are, for tests and for the search index (which wants every language at once). */
export const NAMES = { RASHI, NAKSHATRA, TITHI, PAKSHA, WEEKDAY, YOGA, KARANA, MASA, RITU, AYANA, GRAHA, HORA, CHOGHADIYA };
export const NATIVE_LANGS: readonly Native[] = ["te", "hi", "ta"];

export const rashiL = (lang: Lang, sign: number, fallback: string): string => (lang === "en" ? fallback : (RASHI[lang][sign] ?? fallback));
export const nakL = (lang: Lang, i: number, fallback: string): string => (lang === "en" ? fallback : (NAKSHATRA[lang][i] ?? fallback));

/** A lunar day 1..30 by name: "శుద్ధ నవమి", "पूर्णिमा", "அமாவாசை". English: the engine's own name. */
export function tithiL(lang: Lang, index: number, fallback: string): string {
  if (lang === "en") return fallback;
  if (index === 30) return PAKSHA[lang][2];
  const name = TITHI[lang][(index - 1) % 15] ?? fallback;
  return index === 15 ? name : `${PAKSHA[lang][index < 15 ? 0 : 1]} ${name}`;
}
/** A lunar day's own name without its fortnight (1..15). */
export const tithiBareL = (lang: Lang, k: number, fallback: string): string =>
  lang === "en" ? fallback : (TITHI[lang][k - 1] ?? fallback);

export const weekdayL = (lang: Lang, i: number, fallback: string): string => (lang === "en" ? fallback : (WEEKDAY[lang][i] ?? fallback));
export const weekdayShortL = (lang: Lang, i: number, fallback: string): string =>
  lang === "en" ? fallback : (WEEKDAY_SHORT[lang][i] ?? fallback);
export const yogaL = (lang: Lang, index1: number, fallback: string): string =>
  lang === "en" ? fallback : (YOGA[lang][index1 - 1] ?? fallback);
export const karanaL = (lang: Lang, name: string): string => (lang === "en" ? name : (KARANA[name]?.[lang] ?? name));
export function masaL(lang: Lang, name: string): string {
  if (lang === "en") return name;
  return MASA[lang][MASA_LATIN.indexOf(name as (typeof MASA_LATIN)[number])] ?? name;
}
export function rituL(lang: Lang, name: string): string {
  if (lang === "en") return name;
  return RITU[lang][RITU_LATIN.indexOf(name as (typeof RITU_LATIN)[number])] ?? name;
}
export const ayanaL = (lang: Lang, a: "uttarayana" | "dakshinayana", fallback: string): string =>
  lang === "en" ? fallback : AYANA[lang][a === "uttarayana" ? 0 : 1];
export const grahaL = (lang: Lang, id: GrahaId, fallback: string): string => (lang === "en" ? fallback : GRAHA[lang][id]);
/** "Jupiter hour" → "గురు హోర". English is built by the caller's own sentence. */
export const horaL = (lang: Lang, id: GrahaId, fallback: string): string => (lang === "en" ? fallback : HORA[lang][id]);
export const chogL = (lang: Lang, name: ChoghadiyaName): string => (lang === "en" ? name : CHOGHADIYA[name][lang]);
/** The sign whose Sanskrit name this is, or -1. */
export const signIndexOf = (sanskrit: string): number => SIGN_NAMES.indexOf(sanskrit as (typeof SIGN_NAMES)[number]);
