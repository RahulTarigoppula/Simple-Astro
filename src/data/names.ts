// Names for a baby, filed under the opening sound tradition gives each quarter of a birth star
// (the sounds are `NAME_SOUNDS` in `src/engine/namesounds.ts`). A hand-kept list of given names in
// everyday use, each with a short meaning that is well attested; a name whose meaning is doubtful
// is left out rather than guessed. Reference only: families choose freely.
//
// This file is large and must stay out of the first load: import it with `import()` from a screen.
//
// Spelling: the familiar Indian spelling with length marks (ā ī ū) and dots for the retroflex
// letters; "sh" stands for both श and ष, "ch" for च, "chh" for छ, "zh" for the Tamil ழ. A name files
// under its first consonant and first vowel, long with short (ā with a), "ai" with e, "au" with o,
// and ऋ with "ri" as it is said in the north. Names that open with a joined sound (two consonants
// together: Pra-, Shri-, Shyā-; or a consonant with ऋ: Kṛ-, Mṛ-) have no sound in the old table.
// They are kept apart in JOINED below and filed by a modern habit, never mixed into RAW.
//
// One line per name: Latin | Devanagari | g (girl) b (boy) e (either) | meaning | from | usual plain spelling.

export type NameGender = "girl" | "boy" | "either";
/** The language a name comes from when it is not Sanskrit. */
export type NameOrigin = "sa" | "ta" | "te" | "hi" | "mr" | "gu" | "pa" | "ur";

export const ORIGIN_LABEL: Record<NameOrigin, string> = {
  sa: "Sanskrit",
  ta: "Tamil",
  te: "Telugu",
  hi: "Hindi",
  mr: "Marathi",
  gu: "Gujarati",
  pa: "Punjabi",
  ur: "Persian or Arabic, through Urdu",
};

export interface BabyName {
  /** With length marks and dots: "Āditya". */
  name: string;
  /** Without them: "Aditya". */
  plain: string;
  /** In Devanagari: "आदित्य". */
  deva: string;
  gender: NameGender;
  meaning: string;
  origin: NameOrigin;
  /** The opening sound it files under, as written in NAME_SOUNDS: "A", "Ka", "Chha". */
  sound: string;
  /**
   * Only on a name that opens with a joined sound: the opening as written, "Shr", "Pr", "Kr".
   * Its `sound` is then the modern habit (first consonant, and the vowel after the cluster), which
   * may not be one of the 108 sounds of the table at all ("Shu" for Shruti).
   */
  joined?: string;
  /**
   * Only on a name that begins with B: the sound it really begins with, "Ba". Its `sound` is the
   * table's sound that many almanacs read that way ("Va"). See ALSO_READ_AS in the engine.
   */
  readAs?: string;
}

const RAW: Record<string, string> = {
  A: `
Āditya|आदित्य|b|the Sun; son of Aditi
Abhay|अभय|b|fearless
Abhinav|अभिनव|b|new, fresh
Abhijit|अभिजित|b|victorious
Abhishek|अभिषेक|b|consecration, anointing
Abhimanyu|अभिमन्यु|b|spirited; Arjuna's son
Achyut|अच्युत|b|unfailing; a name of Viṣṇu
Advait|अद्वैत|b|non-dual, one without a second
Agastya|अगस्त्य|b|the sage Agastya; the star Canopus
Ajay|अजय|b|unconquered
Ajit|अजित|b|unconquered
Akhil|अखिल|b|whole, entire
Akshay|अक्षय|b|imperishable
Amar|अमर|b|immortal
Amit|अमित|b|boundless
Amogh|अमोघ|b|unfailing
Amol|अमोल|b|priceless|hi
Amrit|अमृत|b|nectar of immortality
Anand|आनंद|b|joy, bliss
Anant|अनंत|b|endless
Angad|अंगद|b|armlet; a hero of the Rāmāyaṇa
Aniket|अनिकेत|b|without a fixed home; a name of Śiva
Anil|अनिल|b|wind
Anirudh|अनिरुद्ध|b|unobstructed
Ankit|अंकित|b|marked, inscribed
Anmol|अनमोल|b|priceless|hi
Anshul|अंशुल|b|radiant
Anshuman|अंशुमान|b|radiant; the Sun
Anupam|अनुपम|b|incomparable
Arjun|अर्जुन|b|bright, white; the Pāṇḍava hero
Arun|अरुण|b|dawn-red; charioteer of the Sun
Arvind|अरविंद|b|lotus
Ashok|अशोक|b|without sorrow
Ashwin|अश्विन|b|of the Aśvin twins; a lunar month
Atul|अतुल|b|matchless
Avinash|अविनाश|b|indestructible
Ākāsh|आकाश|b|sky
Ālok|आलोक|b|light, brightness
Āryan|आर्यन|b|noble
Āyush|आयुष|b|long life
Amūlya|अमूल्य|b|priceless
Anagh|अनघ|b|sinless, faultless
Aditi|अदिति|g|boundless; mother of the gods
Akshara|अक्षरा|g|imperishable; a letter
Alakā|अलका|g|curl of hair; Kubera's city
Amalā|अमला|g|spotless, pure
Ambikā|अंबिका|g|mother; a name of Pārvatī
Amritā|अमृता|g|immortal; nectar
Anasūyā|अनसूया|g|free of envy
Anjali|अंजलि|g|offering with joined palms
Ankitā|अंकिता|g|marked, inscribed
Annapūrṇā|अन्नपूर्णा|g|full of food; the goddess who nourishes
Anurādhā|अनुराधा|g|the seventeenth birth star
Anupamā|अनुपमा|g|incomparable
Ananyā|अनन्या|g|unlike any other
Anaghā|अनघा|g|sinless, faultless
Aparṇā|अपर्णा|g|a name of Pārvatī
Aparājitā|अपराजिता|g|unconquered
Apūrvā|अपूर्वा|g|unprecedented, rare
Archanā|अर्चना|g|worship
Arpitā|अर्पिता|g|offered, dedicated
Arundhatī|अरुंधती|g|wife of Vasiṣṭha; the star Alcor
Aruṇā|अरुणा|g|dawn-red
Ashwinī|अश्विनी|g|the first birth star
Asmitā|अस्मिता|g|sense of self, pride
Avanī|अवनी|g|the earth
Avantikā|अवंतिका|g|of Avanti (Ujjain)
Abhilāshā|अभिलाषा|g|wish, desire
Ābhā|आभा|g|glow, lustre
Ādyā|आद्या|g|first, primordial
Ākānkshā|आकांक्षा|g|wish, aspiration
Ākṛti|आकृति|g|form, shape
Ānandī|आनंदी|g|joyful
Ārādhanā|आराधना|g|worship, devotion
Āratī|आरती|g|the rite of waving lamps
Āryā|आर्या|g|noble woman
Āshā|आशा|g|hope
Anbu|अन्बु|e|love|ta
Aruḷ|अरुळ|e|grace|ta|Arul
Amudā|अमुदा|g|nectar|ta|Amudha
Arasu|अरसु|b|king|ta
Anbarasan|अन्बरसन|b|king of love|ta`,
  I: `
Indra|इंद्र|b|king of the gods
Indrajit|इंद्रजित|b|conqueror of Indra
Indranīl|इंद्रनील|b|sapphire
Indrasen|इंद्रसेन|b|having Indra's army
Īshān|ईशान|b|lord; the north-east; a name of Śiva
Īshwar|ईश्वर|b|lord
Indirā|इंदिरा|g|a name of Lakṣmī
Indu|इंदु|e|the Moon
Indumatī|इंदुमती|g|having the Moon; full-moon night
Indulekhā|इंदुलेखा|g|crescent of the Moon
Indrāṇī|इंद्राणी|g|wife of Indra
Īshā|ईशा|g|ruling; a name of Pārvatī
Īshānī|ईशानी|g|a name of Durgā
Īshwarī|ईश्वरी|g|goddess
Īpsitā|ईप्सिता|g|desired
Ilā|इला|g|the earth; speech
Irā|इरा|g|the earth; a name of Sarasvatī
Ichchhā|इच्छा|g|wish
Ilango|इलंगो|b|young prince|ta
Iniyan|इनियन|b|sweet-natured|ta
Iniyā|इनिया|g|sweet|ta
Isai|इसै|e|music|ta
Inbā|इन्बा|e|joy|ta`,
  U: `
Uday|उदय|b|rising, sunrise
Udayan|उदयन|b|rising; a legendary king
Udit|उदित|b|risen
Udbhav|उद्भव|b|origin, birth
Uddhav|उद्धव|b|a friend of Kṛṣṇa
Ujjwal|उज्ज्वल|b|bright
Ullās|उल्लास|b|delight
Umang|उमंग|b|enthusiasm|hi
Umesh|उमेश|b|lord of Umā; Śiva
Unmesh|उन्मेष|b|opening, blossoming
Upendra|उपेंद्र|b|younger brother of Indra; Viṣṇu
Utkarsh|उत्कर्ष|b|excellence, rising high
Utsav|उत्सव|b|festival
Uttam|उत्तम|b|best
Ūrjit|ऊर्जित|b|powerful, vigorous
Umā|उमा|g|a name of Pārvatī
Ushā|उषा|g|dawn
Ūrmilā|ऊर्मिला|g|of the waves; wife of Lakṣmaṇa|sa|Urmila
Ūrmi|ऊर्मि|g|wave
Ūrjā|ऊर्जा|g|energy
Urvashī|उर्वशी|g|a celestial nymph
Urvī|उर्वी|g|the earth
Uditā|उदिता|g|risen
Ujjwalā|उज्ज्वला|g|bright
Unnati|उन्नति|g|progress, rise
Upamā|उपमा|g|likeness, comparison
Upāsanā|उपासना|g|worship
Utpalā|उत्पला|g|blue lotus
Uttarā|उत्तरा|g|higher; northern; Abhimanyu's wife`,
  E: `
Eklavya|एकलव्य|b|the devoted archer of the Mahābhārata
Eknāth|एकनाथ|b|the one lord
Ekāgra|एकाग्र|b|one-pointed, focused
Ekadant|एकदंत|b|one-tusked; Gaṇeśa
Airāvat|ऐरावत|b|Indra's elephant
Ekatā|एकता|g|unity
Eshā|एषा|g|wish, desire
Elā|एला|g|cardamom
Eṇākshī|एणाक्षी|g|doe-eyed
Aishwaryā|ऐश्वर्या|g|lordly splendour, majesty
Aindrī|ऐंद्री|g|of Indra; a name of Durgā
Ezhil|एळिल|e|beauty|ta
Ezhilarasi|एळिलरसी|g|queen of beauty|ta`,
  O: `
Om|ओम|e|the sacred syllable
Omkār|ओंकार|b|the syllable Om
Omprakāsh|ओमप्रकाश|b|light of Om
Ojas|ओजस|b|vigour, vitality
Ojasvī|ओजस्वी|e|full of vigour
Ojasvinī|ओजस्विनी|g|full of vigour
Oviyā|ओविया|g|painting, a work of art|ta`,
  Ka: `
Kamal|कमल|b|lotus
Kamalesh|कमलेश|b|lord of Kamalā; Viṣṇu
Kamalnayan|कमलनयन|b|lotus-eyed
Kanak|कनक|e|gold
Kānhā|कान्हा|b|a pet name of Kṛṣṇa|hi
Kanhaiyā|कन्हैया|b|Kṛṣṇa|hi
Kapil|कपिल|b|tawny; the sage Kapila
Kapīsh|कपीश|b|lord of the monkeys; Hanumān
Karṇ|कर्ण|b|ear; the generous hero of the Mahābhārata|sa|Karan
Kārtik|कार्तिक|b|of the Kṛttikās; a lunar month
Kārtikeya|कार्तिकेय|b|son of the Kṛttikās; Skanda
Kartār|करतार|b|the creator|pa
Karuṇākar|करुणाकर|b|mine of compassion
Kāshīnāth|काशीनाथ|b|lord of Kāśī; Śiva
Kashyap|कश्यप|b|the sage Kaśyapa
Kalyāṇ|कल्याण|b|welfare, good fortune
Kālidās|कालिदास|b|servant of Kālī
Kavi|कवि|b|poet
Kāmesh|कामेश|b|lord of desire
Kamalā|कमला|g|lotus; a name of Lakṣmī
Kamalinī|कमलिनी|g|lotus plant, lotus pond
Kalā|कला|g|art
Kalāvatī|कलावती|g|artistic
Kalpanā|कल्पना|g|imagination
Kalyāṇī|कल्याणी|g|auspicious
Kāmākshī|कामाक्षी|g|with loving eyes; the goddess of Kāñcī
Kāminī|कामिनी|g|loving woman
Kāmyā|काम्या|g|desirable
Kāmeshwarī|कामेश्वरी|g|goddess of desire; Lalitā
Kānchan|कांचन|e|gold
Kāntā|कांता|g|beloved
Kānti|कांति|g|lustre, beauty
Kanakalatā|कनकलता|g|golden creeper
Karuṇā|करुणा|g|compassion
Kāshī|काशी|e|the shining city, Vārāṇasī
Kātyāyanī|कात्यायनी|g|a form of Durgā
Kāverī|कावेरी|g|the river Kāverī
Kavitā|कविता|g|poem
Kāvyā|काव्या|g|poetry
Kājal|काजल|g|kohl|hi
Kālī|काली|g|the dark goddess
Kālindī|कालिंदी|g|the river Yamunā
Kayal|कयल|g|carp, an image of lovely eyes|ta
Kayalvizhi|कयलविळि|g|with eyes like the carp|ta
Kaṇmaṇi|कण्मणि|g|apple of the eye|ta
Kaṇṇan|कण्णन|b|Kṛṣṇa, in Tamil|ta
Kaṇṇammā|कण्णम्मा|g|dear one|ta
Kadir|कदिर|b|ray of light|ta|Kathir
Kadiravan|कदिरवन|b|the Sun|ta|Kathiravan
Kalai|कलै|e|art|ta
Kalaiselvi|कलैसेल्वी|g|treasure of the arts|ta
Kalaivāṇi|कलैवाणी|g|goddess of the arts; Sarasvatī|ta
Kanimozhi|कनिमोळि|g|sweet-spoken|ta`,
  Ki: `
Kiraṇ|किरण|e|ray of light
Kiraṇmayī|किरणमयी|g|made of rays, radiant
Kishor|किशोर|b|youth
Kishan|किशन|b|Kṛṣṇa|hi
Kirīṭ|किरीट|b|crown
Kirīṭī|किरीटी|b|the crowned one; Arjuna
Kīrtan|कीर्तन|b|singing of praise
Kishorī|किशोरी|g|young girl; a name of Rādhā
Kīrti|कीर्ति|e|fame
Kīrtanā|कीर्तना|g|singing of praise
Kinnarī|किन्नरी|g|celestial musician
Kimayā|किमया|g|magic, a wonder|mr`,
  Ku: `
Kumār|कुमार|b|boy, prince
Kumāraswāmī|कुमारस्वामी|b|the lord Kumāra; Skanda
Kuṇāl|कुणाल|b|a bird of the hills; Aśoka's son
Kuber|कुबेर|b|god of riches
Kuldīp|कुलदीप|b|lamp of the family
Kulbhūshaṇ|कुलभूषण|b|ornament of the family
Kulashekhar|कुलशेखर|b|crest of the family
Kulwant|कुलवंत|b|of good family|pa
Kush|कुश|b|sacred grass; Rāma's son
Kushal|कुशल|b|skilful; well
Kushāgra|कुशाग्र|b|sharp as the tip of kuśa grass
Kundan|कुंदन|b|pure gold|hi
Kunj|कुंज|b|bower, grove
Kunjbihārī|कुंजबिहारी|b|he who sports in the groves; Kṛṣṇa
Kumaran|कुमरन|b|the youthful one; Murugan|ta
Kumārī|कुमारी|g|maiden; the goddess as a girl
Kumud|कुमुद|e|white water-lily
Kumudinī|कुमुदिनी|g|water-lily pond
Kumkum|कुमकुम|g|vermilion
Kuntī|कुंती|g|mother of the Pāṇḍavas
Kusum|कुसुम|g|flower
Kuhū|कुहू|g|the cuckoo's call; the new-moon night
Kuyil|कुयिल|g|cuckoo|ta
Kurinji|कुरिंजी|g|the hill flower that blooms once in twelve years|ta`,
  Gha: `
Ghanashyām|घनश्याम|b|dark as a rain cloud; Kṛṣṇa
Ghanānand|घनानंद|b|deep joy`,
  Chha: `
Chhavi|छवि|g|image; radiance
Chhāyā|छाया|g|shade, shadow; wife of the Sun`,
  Ke: `
Keshav|केशव|b|long-haired; a name of Kṛṣṇa
Kedār|केदार|b|a field; Śiva of Kedārnāth
Kedārnāth|केदारनाथ|b|lord of Kedār; Śiva
Ketan|केतन|b|banner; home
Kesarī|केसरी|b|lion; Hanumān's father
Keyūr|केयूर|b|armlet
Kailāsh|कैलाश|b|Śiva's mountain
Kaivalya|कैवल्य|b|aloneness, final freedom
Kairav|कैरव|b|white water-lily
Kesar|केसर|e|saffron
Ketakī|केतकी|g|screw-pine flower
Kairavī|कैरवी|g|moonlight`,
  Ko: `
Kovid|कोविद|b|learned, skilled
Kodaṇḍarām|कोदंडराम|b|Rāma with the bow
Koṭeshwar|कोटेश्वर|b|lord of crores; Śiva
Kaushal|कौशल|b|skill
Kaushik|कौशिक|b|of Kuśika's line; Viśvāmitra
Kaustubh|कौस्तुभ|b|Viṣṇu's jewel
Kaunteya|कौंतेय|b|son of Kuntī; Arjuna
Komal|कोमल|g|tender, soft
Kokilā|कोकिला|g|cuckoo
Kaushalyā|कौशल्या|g|princess of Kosala; Rāma's mother
Kaumudī|कौमुदी|g|moonlight
Kaushikī|कौशिकी|g|a name of Durgā; a river
Kaumārī|कौमारी|g|the power of Kumāra; a mother goddess
Komalavalli|कोमलवल्ली|g|tender creeper|ta
Kōdai|कोदै|g|garland; a name of Āṇḍāḷ|ta|Kothai`,
  Ha: `
Hari|हरि|b|a name of Viṣṇu
Harīsh|हरीश|b|lord Hari|sa|Harish
Harishchandra|हरिश्चंद्र|b|the king famed for truth
Haridās|हरिदास|b|servant of Hari
Harihar|हरिहर|b|Viṣṇu and Śiva as one
Hariprasād|हरिप्रसाद|b|grace of Hari
Harit|हरित|b|green
Harsh|हर्ष|b|joy
Harshit|हर्षित|b|joyful
Harshad|हर्षद|b|giver of joy
Harshal|हर्षल|b|glad|mr
Harshavardhan|हर्षवर्धन|b|increaser of joy
Hanumān|हनुमान|b|the devoted hero of the Rāmāyaṇa
Hans|हंस|b|swan
Hansrāj|हंसराज|b|king of swans
Hārdik|हार्दिक|b|heartfelt
Hasmukh|हसमुख|b|smiling-faced|gu
Haladhar|हलधर|b|plough-bearer; Balarāma
Hayagrīv|हयग्रीव|b|horse-necked; a form of Viṣṇu
Harjīt|हरजीत|b|God's victory|pa
Harprīt|हरप्रीत|e|love of God|pa|Harpreet
Harshā|हर्षा|g|joy
Harshitā|हर्षिता|g|joyful
Harshadā|हर्षदा|g|giver of joy
Harshiṇī|हर्षिणी|g|joyful
Hariṇī|हरिणी|g|doe
Haripriyā|हरिप्रिया|g|beloved of Hari; Lakṣmī
Haritā|हरिता|g|green
Hansā|हंसा|g|swan
Hansikā|हंसिका|g|little swan
Hāsinī|हासिनी|g|laughing, smiling`,
  Hi: `
Himānshu|हिमांशु|b|cool-rayed; the Moon
Himālay|हिमालय|b|abode of snow
Himavān|हिमवान|b|snowy; the Himālaya
Himādri|हिमाद्रि|b|snow mountain; the Himālaya
Himakar|हिमकर|b|maker of cold; the Moon
Himesh|हिमेश|b|lord of snow
Hiraṇya|हिरण्य|b|gold
Hitesh|हितेश|b|lord of well-being
Hīrālāl|हीरालाल|b|precious as a diamond|hi
Hīrā|हीरा|e|diamond|hi
Hitaishī|हितैषी|e|well-wisher
Himānī|हिमानी|g|mass of snow, glacier
Himajā|हिमजा|g|born of the snow mountain; Pārvatī
Himabindu|हिमबिंदु|g|drop of dew
Hiraṇmayī|हिरण्मयी|g|golden`,
  Hu: `
Humā|हुमा|g|the bird of good fortune|ur`,
  He: `
Hem|हेम|b|gold
Hemant|हेमंत|b|early winter
Hemachandra|हेमचंद्र|b|golden Moon
Hemāng|हेमांग|b|golden-limbed
Hemendra|हेमेंद्र|b|lord of gold
Hemrāj|हेमराज|b|king of gold
Hemādri|हेमाद्रि|b|golden mountain; Meru
Heramba|हेरंब|b|a name of Gaṇeśa
Hemā|हेमा|g|golden
Hemalatā|हेमलता|g|golden creeper
Hemāngī|हेमांगी|g|golden-limbed
Hemāvatī|हेमावती|g|possessing gold; a river
Hemaprabhā|हेमप्रभा|g|golden light
Haimavatī|हैमवती|g|daughter of Himavat; Pārvatī`,
  Da: `
Daksh|दक्ष|b|able, skilled
Dakshesh|दक्षेश|b|lord of Dakṣa; Śiva
Dakshiṇāmūrti|दक्षिणामूर्ति|b|Śiva as the teacher facing south
Darshan|दर्शन|b|sight, vision
Darpaṇ|दर्पण|b|mirror
Dasharath|दशरथ|b|having ten chariots; Rāma's father
Dāsharathi|दाशरथि|b|son of Daśaratha; Rāma
Datta|दत्त|b|given
Dattātreya|दत्तात्रेय|b|Datta, son of Atri; the threefold deity
Dayāl|दयाल|b|kind
Dayānand|दयानंद|b|joy of compassion
Dayānidhi|दयानिधि|b|treasure of compassion
Dayākar|दयाकर|b|source of compassion
Dāmodar|दामोदर|b|with a rope round the waist; Kṛṣṇa
Daṇḍapāṇi|दंडपाणि|b|staff in hand; Murugan
Dānish|दानिश|b|wisdom|ur
Dayā|दया|g|compassion
Dayāvatī|दयावती|g|compassionate
Dayitā|दयिता|g|beloved
Dakshā|दक्षा|g|able, skilled
Dakshiṇā|दक्षिणा|g|offering to a teacher or priest
Dākshāyaṇī|दाक्षायणी|g|daughter of Dakṣa; Satī
Damayantī|दमयंती|g|the subduer; Nala's queen
Darshanā|दर्शना|g|sight, vision
Dāminī|दामिनी|g|lightning`,
  Di: `
Dinesh|दिनेश|b|lord of the day; the Sun
Dinkar|दिनकर|b|day-maker; the Sun
Dinmaṇi|दिनमणि|b|jewel of the day; the Sun
Divākar|दिवाकर|b|day-maker; the Sun
Dilīp|दिलीप|b|a king of the solar line, ancestor of Rāma
Dīp|दीप|b|lamp
Dīpak|दीपक|b|lamp
Dīpankar|दीपंकर|b|lighter of lamps
Dīpesh|दीपेश|b|lord of light
Dīkshit|दीक्षित|b|initiated
Divya|दिव्य|b|divine
Divyānsh|दिव्यांश|b|a part of the divine
Divyānshu|दिव्यांशु|b|divine ray
Divij|दिविज|b|born in heaven
Digvijay|दिग्विजय|b|conquest of all directions
Digambar|दिगंबर|b|sky-clad
Dīnabandhu|दीनबंधु|b|friend of the poor
Dīnadayāl|दीनदयाल|b|kind to the poor
Dīnānāth|दीनानाथ|b|protector of the poor
Dīpā|दीपा|g|lamp
Dīpikā|दीपिका|g|little lamp
Dīpālī|दीपाली|g|row of lamps
Dīpti|दीप्ति|g|radiance
Dīpānjali|दीपांजलि|g|offering of lamps
Dīpshikhā|दीपशिखा|g|flame of a lamp
Dīkshā|दीक्षा|g|initiation
Divyā|दिव्या|g|divine
Dishā|दिशा|g|direction`,
  Du: `
Durgesh|दुर्गेश|b|lord of forts
Durgāprasād|दुर्गाप्रसाद|b|grace of Durgā
Durgādās|दुर्गादास|b|servant of Durgā
Durjay|दुर्जय|b|hard to conquer
Dushyant|दुष्यंत|b|the king who loved Śakuntalā
Durgā|दुर्गा|g|the goddess, hard to reach
Dūrvā|दूर्वा|g|sacred dūrvā grass
Dulārī|दुलारी|g|darling|hi`,
  De: `
Dev|देव|b|a god
Devendra|देवेंद्र|b|king of the gods; Indra
Devesh|देवेश|b|lord of the gods
Devrāj|देवराज|b|king of the gods
Devdās|देवदास|b|servant of God
Devdatt|देवदत्त|b|given by God
Devānand|देवानंद|b|joy of the gods
Devāshīsh|देवाशीष|b|blessing of God
Devānsh|देवांश|b|a part of God
Devaprasād|देवप्रसाद|b|gift of God
Devavrat|देवव्रत|b|of godly vows; Bhīṣma
Devarshi|देवर्षि|b|sage among the gods; Nārada
Devakīnandan|देवकीनंदन|b|Devakī's son; Kṛṣṇa
Deshik|देशिक|b|teacher, guide
Daivik|दैविक|b|divine
Devī|देवी|g|goddess
Devikā|देविका|g|little goddess
Devakī|देवकी|g|Kṛṣṇa's mother
Devayānī|देवयानी|g|daughter of Śukrāchārya
Devashrī|देवश्री|g|divine grace
Devasenā|देवसेना|g|army of the gods; Skanda's consort
Devānganā|देवांगना|g|celestial woman
Devahūti|देवहूति|g|invocation of the gods; mother of Kapila
Devapriyā|देवप्रिया|g|dear to the gods`,
  Ma: `
Madan|मदन|b|god of love
Mādhav|माधव|b|of spring; husband of Lakṣmī; Kṛṣṇa
Madhukar|मधुकर|b|honey-maker; bee
Madhur|मधुर|b|sweet
Madhusūdan|मधुसूदन|b|slayer of Madhu; Kṛṣṇa
Mahesh|महेश|b|great lord; Śiva
Maheshwar|महेश्वर|b|great lord; Śiva
Mahendra|महेंद्र|b|great Indra
Mahāvīr|महावीर|b|great hero
Mahādev|महादेव|b|great god; Śiva
Mahīpāl|महीपाल|b|protector of the earth; king
Malay|मलय|b|the sandalwood mountain
Malhār|मल्हार|b|the monsoon rāga
Mallikārjun|मल्लिकार्जुन|b|Śiva at Śrīśailam
Mānas|मानस|b|of the mind
Mānav|मानव|b|human being
Manīsh|मनीष|b|wise, thoughtful|sa|Manish
Manoj|मनोज|b|born of the mind; the god of love
Manohar|मनोहर|b|heart-stealing, charming
Manorath|मनोरथ|b|heart's wish
Manmohan|मनमोहन|b|enchanter of the mind; Kṛṣṇa
Manmath|मन्मथ|b|churner of the mind; the god of love
Manu|मनु|b|the first man; thinker
Mangal|मंगल|b|auspicious; Mars
Manjunāth|मंजुनाथ|b|a name of Śiva
Mandār|मंदार|b|the coral tree of heaven
Maṇikanṭh|मणिकंठ|b|jewel-necked; Ayyappa
Marīchi|मरीचि|b|ray of light; a sage
Mārkaṇḍeya|मार्कंडेय|b|the ever-young sage
Mārut|मारुत|b|wind
Māruti|मारुति|b|son of the wind; Hanumān
Mayank|मयंक|b|the Moon
Mayūr|मयूर|b|peacock
Madhu|मधु|e|honey; sweet
Maṇi|मणि|e|jewel
Manasvī|मनस्वी|e|wise, high-minded
Mādhavī|माधवी|g|spring creeper
Mādhurī|माधुरी|g|sweetness
Madhubālā|मधुबाला|g|sweet girl
Madhumatī|मधुमती|g|full of honey
Mahālakshmī|महालक्ष्मी|g|the great Lakṣmī
Māheshwarī|माहेश्वरी|g|consort of Maheśvara
Mahī|मही|g|the earth
Mahimā|महिमा|g|greatness, glory
Mahatī|महती|g|great; Nārada's vīṇā
Mahāshwetā|महाश्वेता|g|very white; a name of Sarasvatī
Mahak|महक|g|fragrance|hi
Mālā|माला|g|garland
Mālatī|मालती|g|a fragrant jasmine
Mālavikā|मालविका|g|woman of Mālava; Kālidāsa's heroine
Mālinī|मालिनी|g|garland-wearer; flower-girl
Mallikā|मल्लिका|g|jasmine
Mamatā|ममता|g|affection
Mānasī|मानसी|g|born of the mind
Mānavī|मानवी|g|woman; daughter of Manu
Manīshā|मनीषा|g|wisdom, intellect
Manasvinī|मनस्विनी|g|wise, high-minded
Manoramā|मनोरमा|g|pleasing to the mind
Manojñā|मनोज्ञा|g|pleasing, lovely|sa|Manogya
Mangalā|मंगला|g|auspicious
Manjarī|मंजरी|g|cluster of blossoms
Manju|मंजु|g|lovely, sweet
Manjulā|मंजुला|g|lovely
Mandākinī|मंदाकिनी|g|the heavenly Gaṅgā
Mātangī|मातंगी|g|a form of the goddess
Māyā|माया|g|illusion; creative power
Mayūrī|मयूरी|g|peahen
Malar|मलर|g|flower|ta
Malarvizhi|मलरविळि|g|flower-eyed|ta
Mangai|मंगै|g|young woman|ta
Maṇimēkalai|मणिमेकलै|g|jewelled girdle|ta
Maṇimozhi|मणिमोळि|g|whose words are gems|ta
Maragadam|मरगदम|g|emerald|ta|Maragatham
Malli|मल्ली|g|jasmine|te
Māran|मारन|b|the god of love; a Pāṇḍya title|ta
Maṇivaṇṇan|मणिवण्णन|b|gem-hued; Viṣṇu|ta`,
  Mi: `
Mihir|मिहिर|b|the Sun
Milan|मिलन|b|meeting, union
Milind|मिलिंद|b|bee
Mitra|मित्र|b|friend; a solar deity
Mithilesh|मिथिलेश|b|lord of Mithilā; Janaka
Mithun|मिथुन|b|a pair; the sign Gemini
Mihikā|मिहिका|g|mist, dew
Mitā|मिता|g|measured, moderate
Mitālī|मिताली|g|friendship
Mithilā|मिथिला|g|Sītā's kingdom
Mitravindā|मित्रविंदा|g|she who wins friends; a queen of Kṛṣṇa
Mīrā|मीरा|g|name of the saint-poet Mīrābāī
Mīnā|मीना|g|fish
Mīnākshī|मीनाक्षी|g|fish-eyed; the goddess of Madurai
Mishrī|मिश्री|g|sugar crystal|hi
Minnal|मिन्नल|g|lightning|ta`,
  Mu: `
Mukul|मुकुल|b|bud
Mukund|मुकुंद|b|giver of liberation; Viṣṇu
Muni|मुनि|b|sage
Munīsh|मुनीश|b|lord of sages
Murārī|मुरारी|b|enemy of Mura; Kṛṣṇa
Muralī|मुरली|b|flute
Muralīdhar|मुरलीधर|b|flute-bearer; Kṛṣṇa
Mudit|मुदित|b|glad
Mūrti|मूर्ति|b|form, image
Murugan|मुरुगन|b|the youthful god; Skanda|ta
Murugesan|मुरुगेसन|b|lord Murugan|ta
Muttu|मुत्तु|b|pearl|ta|Muthu
Muttukumār|मुत्तुकुमार|b|the pearl-like prince; Murugan|ta|Muthukumar
Muttuvēl|मुत्तुवेल|b|pearl spear; Murugan|ta|Muthuvel
Mukti|मुक्ति|g|liberation
Muktā|मुक्ता|g|pearl; freed
Muditā|मुदिता|g|glad; joy in others' joy
Mudrā|मुद्रा|g|seal; hand gesture
Mugdhā|मुग्धा|g|innocent, charmed
Muskān|मुस्कान|g|smile|hi
Mullai|मुल्लै|g|a jasmine of the forest land|ta
Muttulakshmī|मुत्तुलक्ष्मी|g|pearl Lakṣmī|ta|Muthulakshmi
Mutyam|मुत्यम|g|pearl|te`,
  Me: `
Megh|मेघ|b|cloud
Meghrāj|मेघराज|b|king of clouds
Meghashyām|मेघश्याम|b|dark as a cloud; Kṛṣṇa
Meru|मेरु|b|the mountain at the world's centre
Mehul|मेहुल|b|rain|gu
Maitreya|मैत्रेय|b|friendly
Maināk|मैनाक|b|a mountain, son of Himālaya
Medhāvī|मेधावी|e|intelligent
Meher|मेहर|e|kindness, grace|ur
Meghā|मेघा|g|cloud
Medhā|मेधा|g|intelligence
Medinī|मेदिनी|g|the earth
Mekhalā|मेखला|g|girdle
Menakā|मेनका|g|a celestial nymph
Maithilī|मैथिली|g|princess of Mithilā; Sītā
Maitreyī|मैत्रेयी|g|the woman sage of the Upaniṣads
Maitrī|मैत्री|g|friendship, goodwill
Mainā|मैना|g|myna bird|hi`,
  Mo: `
Mohan|मोहन|b|enchanting; Kṛṣṇa
Mohit|मोहित|b|enchanted
Mohak|मोहक|b|charming
Mohandās|मोहनदास|b|servant of Mohan (Kṛṣṇa)
Moksh|मोक्ष|b|liberation
Motīlāl|मोतीलाल|b|dear as a pearl|hi
Mauli|मौलि|b|crown, crest
Maulik|मौलिक|b|original
Motī|मोती|e|pearl|hi
Mohinī|मोहिनी|g|enchantress
Mohanā|मोहना|g|enchanting
Mokshā|मोक्षा|g|liberation
Mokshadā|मोक्षदा|g|giver of liberation
Mogrā|मोगरा|g|Arabian jasmine|mr
Mozhi|मोळि|g|language, word|ta`,
  Ta: `
Tanay|तनय|b|son
Tanuj|तनुज|b|son
Tanmay|तन्मय|b|absorbed in that
Tapan|तपन|b|warming; the Sun
Tapas|तपस|b|austerity; heat
Tapasvī|तपस्वी|b|ascetic
Tarang|तरंग|b|wave
Taruṇ|तरुण|b|young
Tārak|तारक|b|star; one who carries across
Tathāgat|तथागत|b|one who has thus gone; the Buddha
Tamāl|तमाल|b|the dark-barked tamāla tree
Tanayā|तनया|g|daughter
Tanujā|तनुजा|g|daughter
Tanu|तनु|g|slender; body
Tanvī|तन्वी|g|slender
Tanmayī|तन्मयी|g|absorbed in that
Tanushrī|तनुश्री|g|of graceful form
Tapasyā|तपस्या|g|austerity
Tapasvinī|तपस्विनी|g|woman ascetic
Tapatī|तपती|g|daughter of the Sun; the river Tāptī
Taranginī|तरंगिणी|g|river, full of waves
Taruṇī|तरुणी|g|young woman
Tārā|तारा|g|star
Tārakā|तारका|g|star
Tārikā|तारिका|g|little star
Tāriṇī|तारिणी|g|she who carries across
Tamannā|तमन्ना|g|wish|ur
Tamizh|तमिळ|e|Tamil, the language|ta|Tamizh
Tamizhselvi|तमिळसेल्वी|g|treasure of Tamil|ta
Tamizharasan|तमिळरसन|b|king of Tamil|ta
Tangam|तंगम|g|gold|ta|Thangam
Tāmarai|तामरै|g|lotus|ta|Thamarai`,
  Ti: `
Tilak|तिलक|b|the auspicious mark on the forehead
Tīrth|तीर्थ|b|sacred ford, place of pilgrimage
Tishya|तिष्य|b|auspicious; the star Puṣya
Tirupati|तिरुपति|b|the sacred hill of Veṅkaṭeśvara|te
Tirumala|तिरुमल|b|the holy hill|te
Tilottamā|तिलोत्तमा|g|a celestial nymph, fine in every particle
Tilakavatī|तिलकवती|g|adorned with a tilaka
Titikshā|तितिक्षा|g|forbearance
Tithi|तिथि|g|a lunar day
Tirumagaḷ|तिरुमगळ|g|Lakṣmī|ta|Thirumagal`,
  Tu: `
Tushār|तुषार|b|frost, cold spray
Tuhin|तुहिन|b|snow, frost
Tulsīdās|तुलसीदास|b|servant of Tulasī
Tukārām|तुकाराम|b|name of the Marathi saint-poet|mr
Tulasī|तुलसी|g|holy basil
Tushṭi|तुष्टि|g|contentment
Tūlikā|तूलिका|g|painter's brush
Tungā|तुंगा|g|lofty; the river Tuṅgā
Tulā|तुला|g|balance; the sign Libra
Tuljā|तुलजा|g|the goddess Bhavānī of Tuljāpur|mr`,
  Te: `
Tej|तेज|b|radiance, energy
Tejas|तेजस|b|radiance, brilliance
Tejpāl|तेजपाल|b|protector of radiance
Tejomay|तेजोमय|b|made of light
Tejendra|तेजेंद्र|b|lord of radiance
Tejasvī|तेजस्वी|e|radiant
Tejasvinī|तेजस्विनी|g|radiant
Tejashrī|तेजश्री|g|radiant grace
Tejal|तेजल|g|bright|gu
Tēnmozhi|तेनमोळि|g|honey-sweet speech|ta|Thenmozhi`,
  To: `
Tosh|तोष|b|contentment
Toshaṇ|तोषण|b|satisfying, gladdening`,
  Pa: `
Pallav|पल्लव|b|tender new leaf
Pankaj|पंकज|b|mud-born; lotus
Parāg|पराग|b|pollen
Param|परम|b|highest
Paramānand|परमानंद|b|highest bliss
Parameshwar|परमेश्वर|b|supreme lord
Paresh|परेश|b|supreme lord
Parīkshit|परीक्षित|b|the tested one; Arjuna's grandson
Pārth|पार्थ|b|son of Pṛthā; Arjuna
Pārthasārathi|पार्थसारथि|b|Arjuna's charioteer; Kṛṣṇa
Parvat|पर्वत|b|mountain
Pāras|पारस|b|the touchstone that turns iron to gold|hi
Parimal|परिमल|b|fragrance
Paritosh|परितोष|b|contentment
Parichay|परिचय|b|acquaintance, introduction
Parākram|पराक्रम|b|valour
Parantap|परंतप|b|scorcher of foes; Arjuna
Parashurām|परशुराम|b|Rāma with the axe
Parāshar|पराशर|b|the sage, father of Vyāsa
Parjanya|पर्जन्य|b|rain cloud; the rain god
Patanjali|पतंजलि|b|the sage of the Yoga-sūtras
Pashupati|पशुपति|b|lord of creatures; Śiva
Pavan|पवन|b|wind
Pāvan|पावन|b|purifying, holy
Padmanābh|पद्मनाभ|b|lotus-navelled; Viṣṇu
Padmākar|पद्माकर|b|lotus pond
Palāsh|पलाश|b|the flame-of-the-forest tree
Pāṇḍurang|पांडुरंग|b|the white-hued lord; Viṭhobā
Paramjīt|परमजीत|e|supreme victory|pa
Pārijāt|पारिजात|e|the night-flowering coral jasmine of heaven
Pannā|पन्ना|e|emerald|hi
Padmā|पद्मा|g|lotus; Lakṣmī
Padmajā|पद्मजा|g|born of the lotus; Lakṣmī
Padminī|पद्मिनी|g|lotus plant; lotus-like woman
Padmāvatī|पद्मावती|g|possessing lotuses; consort of Veṅkaṭeśvara
Padmapriyā|पद्मप्रिया|g|fond of lotuses; Lakṣmī
Pallavī|पल्लवी|g|tender new leaf; a song's refrain
Pankajā|पंकजा|g|lotus
Pankajākshī|पंकजाक्षी|g|lotus-eyed
Parameshwarī|परमेश्वरी|g|supreme goddess
Pārvatī|पार्वती|g|daughter of the mountain
Parimalā|परिमला|g|fragrance
Paridhi|परिधि|g|circumference, boundary
Parī|परी|g|fairy|ur
Pāvanī|पावनी|g|purifying; the Gaṅgā
Pavitrā|पवित्रा|g|pure
Pāyal|पायल|g|anklet|hi
Palak|पलक|g|eyelid, eyelash|hi
Pāvai|पावै|g|maiden; doll|ta
Pavaḷam|पवळम|g|coral|ta|Pavalam
Pāṇḍiyan|पांडियन|b|a Pāṇḍya king|ta
Pārī|पारी|b|a Sangam-age chief famed for generosity|ta
Paḷani|पळनि|b|Murugan's hill shrine|ta|Palani`,
  Pi: `
Pināk|पिनाक|b|Śiva's bow
Pinākī|पिनाकी|b|bearer of the bow Pināka; Śiva
Pinākpāṇi|पिनाकपाणि|b|Pināka in hand; Śiva
Pītāmbar|पीतांबर|b|clad in yellow; Kṛṣṇa
Pīyūsh|पीयूष|b|nectar
Pingalā|पिंगला|g|tawny; one of the subtle channels
Piyā|पिया|g|beloved|hi`,
  Pu: `
Pushkar|पुष्कर|b|blue lotus; the sacred lake
Pushpak|पुष्पक|b|the flying chariot of Kubera
Pushpendra|पुष्पेंद्र|b|lord of flowers
Punīt|पुनीत|b|pure, holy
Puṇya|पुण्य|b|merit, virtue
Puṇḍarīk|पुंडरीक|b|white lotus
Puṇḍarīkāksh|पुंडरीकाक्ष|b|lotus-eyed; Viṣṇu
Purandar|पुरंदर|b|breaker of forts; Indra
Purushottam|पुरुषोत्तम|b|the highest person; Viṣṇu
Puru|पुरु|b|abundant; an ancient king
Pūrṇendu|पूर्णेंदु|b|full Moon
Pūrṇachandra|पूर्णचंद्र|b|full Moon
Pūrṇānand|पूर्णानंद|b|complete bliss
Pūjit|पूजित|b|worshipped
Pūshan|पूषन|b|nourisher; a solar deity
Pulak|पुलक|b|thrill of joy
Pulkit|पुलकित|b|thrilled with joy
Pulin|पुलिन|b|sandbank, riverbank
Pukhrāj|पुखराज|b|topaz, yellow sapphire|hi
Punarvasu|पुनर्वसु|b|the seventh birth star; return of the light
Pugazh|पुगळ|b|fame|ta
Pushpā|पुष्पा|g|flower
Pushpalatā|पुष्पलता|g|flowering creeper
Pushpānjali|पुष्पांजलि|g|offering of flowers
Pushpitā|पुष्पिता|g|in flower
Pushpavallī|पुष्पवल्ली|g|flowering creeper
Punītā|पुनीता|g|pure, holy
Pūrṇā|पूर्णा|g|full, complete
Pūrṇimā|पूर्णिमा|g|full-moon night
Pūrvā|पूर्वा|g|earlier; eastern
Pūrvī|पूर्वी|g|eastern; an evening rāga
Pūjā|पूजा|g|worship
Pūjitā|पूजिता|g|worshipped
Pūnam|पूनम|g|full-moon night|hi
Pūngoḍi|पूंगोडि|g|flowering creeper|ta|Poongodi
Pūngodai|पूंगोदै|g|garland of flowers|ta|Poongothai
Pūvizhi|पूविळि|g|flower-eyed|ta|Poovizhi
Punnagai|पुन्नगै|g|smile|ta`,
  Sha: `
Shankar|शंकर|b|giver of good; Śiva
Shambhu|शंभु|b|source of happiness; Śiva
Sharad|शरद|b|autumn
Sharaṇ|शरण|b|refuge
Sharva|शर्व|b|a name of Śiva
Shashānk|शशांक|b|hare-marked; the Moon
Shashidhar|शशिधर|b|Moon-bearer; Śiva
Shashikānt|शशिकांत|b|moonstone; dear to the Moon
Shāshwat|शाश्वत|b|eternal
Shatrughna|शत्रुघ्न|b|slayer of foes; Rāma's brother
Shatānand|शतानंद|b|of a hundred joys
Shāntanu|शांतनु|b|a Kuru king, Bhīṣma's father
Shālīn|शालीन|b|modest
Shārdūl|शार्दूल|b|tiger
Shāligrām|शालिग्राम|b|the sacred stone of Viṣṇu
Shaṇmukh|षण्मुख|b|six-faced; Skanda
Shaṇmugam|षण्मुगम|b|six-faced; Murugan|ta
Shashi|शशि|e|the Moon
Shagun|शगुन|g|good omen|hi
Shankarī|शंकरी|g|consort of Śaṅkara; Pārvatī
Shāmbhavī|शांभवी|g|consort of Śambhu; Pārvatī
Shakti|शक्ति|e|power, energy
Shakuntalā|शकुंतला|g|sheltered by birds; Duṣyanta's queen
Shāradā|शारदा|g|of autumn; a name of Sarasvatī
Sharaṇyā|शरण्या|g|giver of refuge
Sharvarī|शर्वरी|g|night
Sharvāṇī|शर्वाणी|g|consort of Śarva; Pārvatī
Sharmilā|शर्मिला|g|shy, modest|hi
Sharmishṭhā|शर्मिष्ठा|g|most joyful; Yayāti's queen
Shashikalā|शशिकला|g|a digit of the Moon
Shashirekhā|शशिरेखा|g|crescent line of the Moon
Shāshwatī|शाश्वती|g|eternal
Shachī|शची|g|power; Indra's queen
Shabarī|शबरी|g|the forest devotee of Rāma
Shabnam|शबनम|g|dew|ur
Shamā|शमा|g|lamp, flame|ur
Shāntā|शांता|g|calm
Shānti|शांति|g|peace
Shālinī|शालिनी|g|modest, well-mannered
Shākambharī|शाकंभरी|g|the goddess who nourishes with greens
Shatarūpā|शतरूपा|g|of a hundred forms; the first woman
Shaṇmukhapriyā|षण्मुखप्रिया|g|dear to Skanda; a rāga`,
  Na: `
Nakul|नकुल|b|mongoose; the fourth Pāṇḍava
Nal|नल|b|the king who loved Damayantī
Nalin|नलिन|b|lotus
Naman|नमन|b|bowing, salutation
Nand|नंद|b|joy; Kṛṣṇa's foster father
Nandan|नंदन|b|son; gladdening; Indra's garden
Nandī|नंदी|b|joyful; Śiva's bull
Nandīsh|नंदीश|b|lord of Nandī; Śiva
Nandakishor|नंदकिशोर|b|Nanda's boy; Kṛṣṇa
Nandlāl|नंदलाल|b|Nanda's darling; Kṛṣṇa
Nandakumār|नंदकुमार|b|Nanda's son; Kṛṣṇa
Naresh|नरेश|b|lord of men; king
Narendra|नरेंद्र|b|lord of men; king
Narasimha|नरसिंह|b|man-lion; Viṣṇu's avatar
Narahari|नरहरि|b|man-lion; Viṣṇu
Narottam|नरोत्तम|b|best of men
Nārāyaṇ|नारायण|b|refuge of beings; Viṣṇu
Nārad|नारद|b|the wandering sage
Narmad|नर्मद|b|giver of delight
Nartan|नर्तन|b|dance
Naṭarāj|नटराज|b|lord of dance; Śiva
Naṭavar|नटवर|b|best of dancers; Kṛṣṇa
Naṭesh|नटेश|b|lord of dancers; Śiva
Nachiketā|नचिकेता|b|the boy who put his questions to Yama
Nabh|नभ|b|sky
Nayan|नयन|b|eye
Navīn|नवीन|b|new
Naval|नवल|b|new, fresh
Navnīt|नवनीत|b|fresh butter
Navratna|नवरत्न|b|nine gems
Nāgarāj|नागराज|b|king of serpents
Nāgendra|नागेंद्र|b|lord of serpents
Nāgesh|नागेश|b|lord of serpents; Śiva
Nāgeshwar|नागेश्वर|b|lord of serpents; Śiva
Nāgabhūshaṇ|नागभूषण|b|adorned with serpents; Śiva
Nāth|नाथ|b|lord, protector
Nāmdev|नामदेव|b|god of the Name; the saint-poet|mr
Nakshatra|नक्षत्र|e|star, lunar mansion
Navjot|नवजोत|e|new light|pa
Navdīp|नवदीप|e|new lamp
Nalinī|नलिनी|g|lotus plant, lotus pond
Namitā|नमिता|g|bowed, humble
Namratā|नम्रता|g|humility
Nandā|नंदा|g|joy
Nandinī|नंदिनी|g|daughter; gladdening
Nanditā|नंदिता|g|gladdened
Nandanā|नंदना|g|daughter
Nārāyaṇī|नारायणी|g|Lakṣmī; Durgā
Narmadā|नर्मदा|g|giver of delight; the river
Nayanā|नयना|g|eye; with lovely eyes
Nayantārā|नयनतारा|g|star of the eye
Navyā|नव्या|g|new; worthy of praise
Nāgamaṇi|नागमणि|g|serpent's jewel
Nargis|नरगिस|g|narcissus|ur
Nangai|नंगै|g|lady|ta
Nappinnai|नप्पिन्नै|g|Kṛṣṇa's beloved in Tamil tradition|ta`,
  Pe: `
Perumāḷ|पेरुमाळ|b|the great one; Viṣṇu|ta|Perumal
Perundēvi|पेरुंदेवी|g|the great goddess; Lakṣmī at Kāñcī|ta`,
  Po: `
Paurav|पौरव|b|descendant of Pūru
Paulomī|पौलोमी|g|daughter of Puloman; Indra's queen
Paurṇimā|पौर्णिमा|g|full-moon night|mr
Pauravī|पौरवी|g|a woman of Pūru's line
Ponni|पोन्नी|g|the golden one; the river Kāverī|ta
Ponmaṇi|पोन्मणि|g|golden gem|ta
Ponmalar|पोन्मलर|g|golden flower|ta
Ponnarasi|पोन्नरसी|g|golden queen|ta`,
  Ra: `
Rām|राम|b|pleasing; the hero of the Rāmāyaṇa
Rāmachandra|रामचंद्र|b|Rāma, lovely as the Moon
Rāmakrishna|रामकृष्ण|b|Rāma and Kṛṣṇa
Rāmānuj|रामानुज|b|Rāma's younger brother; Lakṣmaṇa
Rāmdās|रामदास|b|servant of Rāma
Rāmprasād|रामप्रसाद|b|grace of Rāma
Rāmeshwar|रामेश्वर|b|Rāma's lord; Śiva
Rāmnāth|रामनाथ|b|Rāma's lord; Śiva
Ramaṇ|रमण|b|pleasing, delighting
Ramesh|रमेश|b|lord of Ramā; Viṣṇu
Rāghav|राघव|b|descendant of Raghu; Rāma
Rāghavendra|राघवेंद्र|b|chief of the Raghus; Rāma
Raghu|रघु|b|swift; Rāma's ancestor
Raghunāth|रघुनाथ|b|lord of the Raghus; Rāma
Raghuvīr|रघुवीर|b|hero of the Raghus; Rāma
Raghunandan|रघुनंदन|b|joy of the Raghus; Rāma
Raghupati|रघुपति|b|lord of the Raghus; Rāma
Rādheshyām|राधेश्याम|b|Rādhā and Kṛṣṇa
Rāj|राज|b|king; rule
Rājā|राजा|b|king
Rājan|राजन|b|king
Rājesh|राजेश|b|king of kings
Rājendra|राजेंद्र|b|lord of kings
Rājeshwar|राजेश्वर|b|lord of kings
Rājīv|राजीव|b|blue lotus
Rājkumār|राजकुमार|b|prince
Rājarshi|राजर्षि|b|royal sage
Rājashekhar|राजशेखर|b|crest of kings
Rajat|रजत|b|silver
Rajnīsh|रजनीश|b|lord of night; the Moon
Rakshit|रक्षित|b|protected
Ranjan|रंजन|b|pleasing, delighting
Raṇjīt|रणजीत|b|victor in battle|sa|Ranjit
Raṇvīr|रणवीर|b|hero in battle
Raṇdhīr|रणधीर|b|steadfast in battle
Ranganāth|रंगनाथ|b|lord of Śrīraṅgam; Viṣṇu
Rasik|रसिक|b|one who has taste; connoisseur
Ratan|रतन|b|jewel|hi
Ratnākar|रत्नाकर|b|mine of jewels; the ocean
Ratnesh|रत्नेश|b|lord of jewels
Ratīsh|रतीश|b|lord of Rati; the god of love
Ravi|रवि|b|the Sun
Ravīndra|रवींद्र|b|lord Sun
Ravikiraṇ|रविकिरण|b|sunbeam
Ravishankar|रविशंकर|b|the Sun and Śiva
Ravitej|रवितेज|b|radiance of the Sun
Ravikānt|रविकांत|b|sunstone; dear to the Sun
Raviprakāsh|रविप्रकाश|b|light of the Sun
Rāhul|राहुल|b|name of the Buddha's son
Rākesh|राकेश|b|lord of the full-moon night; the Moon
Rachit|रचित|b|created, composed
Rāmalingam|रामलिंगम|b|the liṅga worshipped by Rāma|ta
Ramā|रमा|g|delighting; Lakṣmī
Ramaṇī|रमणी|g|delightful woman
Ramyā|रम्या|g|delightful, lovely
Rambhā|रंभा|g|a celestial nymph
Rādhā|राधा|g|success, prosperity; Kṛṣṇa's beloved
Rādhikā|राधिका|g|Rādhā
Rāgiṇī|रागिणी|g|a melody (a feminine rāga)
Rājkumārī|राजकुमारी|g|princess
Rājeshwarī|राजेश्वरी|g|queen of kings; the goddess
Rājlakshmī|राजलक्ष्मी|g|royal fortune
Rājashrī|राजश्री|g|royal glory
Rājyalakshmī|राज्यलक्ष्मी|g|fortune of the kingdom
Rajnī|रजनी|g|night
Rajnīgandhā|रजनीगंधा|g|night-fragrant; tuberose
Rākā|राका|g|full-moon night
Rākhī|राखी|g|the thread of protection|hi
Rakshā|रक्षा|g|protection
Rakshitā|रक्षिता|g|protected
Rachanā|रचना|g|creation, composition
Rachitā|रचिता|g|created, composed
Ranjanā|रंजना|g|pleasing, delighting
Ranjinī|रंजिनी|g|pleasing
Ranjitā|रंजिता|g|delighted; coloured
Ranganāyakī|रंगनायकी|g|consort of Raṅganātha
Rasikā|रसिका|g|woman of taste
Rashmi|रश्मि|g|ray of light
Rāshi|राशि|g|sign of the zodiac; heap
Rati|रति|g|delight; wife of the god of love
Ratnā|रत्ना|g|jewel
Ratnāvalī|रत्नावली|g|string of jewels
Ratnaprabhā|रत्नप्रभा|g|lustre of jewels
Rāvī|रावी|g|the river Rāvī
Rānī|रानी|g|queen|hi
Rāsāttī|रासात्ती|g|queen, dear girl|ta|Rasathi`,
  Ri: `
Ṛshi|ऋषि|b|seer, sage
Ṛshabh|ऋषभ|b|bull; the best; the second note of the scale
Ṛtvik|ऋत्विक|b|priest of the sacrifice
Ṛtuparṇ|ऋतुपर्ण|b|a king of Ayodhyā, friend of Nala
Ṛju|ऋजु|b|straight, upright
Ṛddhimān|ऋद्धिमान|b|prosperous
Ripudaman|रिपुदमन|b|subduer of enemies
Ripunjay|रिपुंजय|b|conqueror of enemies
Ṛtu|ऋतु|g|season
Ṛddhi|ऋद्धि|g|prosperity, growth
Ṛchā|ऋचा|g|a verse of the Ṛgveda
Ṛtambharā|ऋतंभरा|g|bearer of truth
Ṛshikā|ऋषिका|g|woman seer
Rīti|रीति|g|custom, manner, style
Rimjhim|रिमझिम|g|the patter of light rain|hi`,
  Ru: `
Rudra|रुद्र|b|the roarer; Śiva
Rudrāksh|रुद्राक्ष|b|Rudra's eye; the sacred bead
Rudresh|रुद्रेश|b|lord Rudra
Ruchir|रुचिर|b|bright, pleasing
Rūp|रूप|b|form, beauty
Rūpak|रूपक|b|figure, metaphor; a rhythm
Rūpesh|रूपेश|b|lord of beauty
Rudrāṇī|रुद्राणी|g|consort of Rudra; Pārvatī
Rukmiṇī|रुक्मिणी|g|adorned with gold; Kṛṣṇa's queen
Ruchi|रुचि|g|taste, liking; lustre
Ruchirā|रुचिरा|g|bright, pleasing
Rūpā|रूपा|g|form, beauty; silver
Rūpālī|रूपाली|g|beautiful
Rūpamatī|रूपमती|g|beautiful
Rūpavatī|रूपवती|g|beautiful
Rūpasī|रूपसी|g|beautiful woman
Rūpiṇī|रूपिणी|g|having form, beautiful
Rūhī|रूही|g|of the soul|ur
Runjhun|रुनझुन|g|tinkling of anklets|hi`,
  Re: `
Revant|रेवंत|b|son of the Sun, lord of horsemen
Raivat|रैवत|b|of Revatī; a Manu; a mountain
Rekhā|रेखा|g|line
Reṇu|रेणु|g|dust, pollen
Reṇukā|रेणुका|g|mother of Paraśurāma
Revā|रेवा|g|the river Narmadā
Revatī|रेवती|g|rich; the last birth star
Reshmā|रेशमा|g|silken|ur`,
  Ro: `
Rohit|रोहित|b|red; the rising Sun
Rohan|रोहन|b|ascending
Rohitāshva|रोहिताश्व|b|having red horses; son of Hariścandra
Rohiṇīsh|रोहिणीश|b|lord of Rohiṇī; the Moon
Rochan|रोचन|b|shining, bright
Roshan|रोशन|e|bright, light|ur
Raunak|रौनक|b|brightness, splendour|ur
Rohiṇī|रोहिणी|g|the red one; the fourth birth star
Rochanā|रोचना|g|bright, radiant
Roshnī|रोशनी|g|light|ur
Rojā|रोजा|g|rose|te`,
  La: `
Lakshmaṇ|लक्ष्मण|b|bearing auspicious marks; Rāma's brother
Lakshmīkānt|लक्ष्मीकांत|b|beloved of Lakṣmī; Viṣṇu
Lakshmīnārāyaṇ|लक्ष्मीनारायण|b|Lakṣmī and Nārāyaṇa
Lakshmīpati|लक्ष्मीपति|b|husband of Lakṣmī; Viṣṇu
Lakshya|लक्ष्य|b|aim, target
Lalit|ललित|b|graceful, lovely
Lav|लव|b|Rāma's son; a tiny part
Lāl|लाल|b|dear one; ruby|hi
Lakhan|लखन|b|Lakṣmaṇa, as spoken|hi
Lambodar|लंबोदर|b|big-bellied; Gaṇeśa
Lakshmī|लक्ष्मी|g|good fortune; the goddess of plenty
Lakshitā|लक्षिता|g|marked, noticed
Lalitā|ललिता|g|graceful; the goddess Lalitā
Latā|लता|g|creeper, vine
Latikā|लतिका|g|little creeper
Latāngī|लतांगी|g|slender as a creeper
Lāvaṇyā|लावण्या|g|beauty, grace
Lāsyā|लास्या|g|the graceful dance of Pārvatī
Lahar|लहर|g|wave|hi
Laharī|लहरी|g|wave
Lajjā|लज्जा|g|modesty
Lajjāvatī|लज्जावती|g|modest; the touch-me-not plant
Lālimā|लालिमा|g|rosy glow|hi
Lāḍlī|लाडली|g|darling|hi`,
  Li: `
Līlādhar|लीलाधर|b|bearer of the divine play; Kṛṣṇa
Lingarāj|लिंगराज|b|king of the liṅga; Śiva
Lingesh|लिंगेश|b|lord of the liṅga; Śiva
Likhit|लिखित|b|written
Līlā|लीला|g|divine play
Līlāvatī|लीलावती|g|playful, charming
Līnā|लीना|g|absorbed, merged
Lipi|लिपि|g|script, writing
Likhitā|लिखिता|g|written`,
  Lu: `
Lumbinī|लुंबिनी|g|the Buddha's birthplace`,
  Le: `
Lekhā|लेखा|g|writing; a line
Lailā|लैला|g|night|ur`,
  Lo: `
Lokesh|लोकेश|b|lord of the world
Lokanāth|लोकनाथ|b|lord of the world
Lokendra|लोकेंद्र|b|lord of the world
Lokeshwar|लोकेश्वर|b|lord of the world
Lokpāl|लोकपाल|b|guardian of the world
Lokapriya|लोकप्रिय|b|loved by the people
Lokranjan|लोकरंजन|b|pleasing the people
Lochan|लोचन|b|eye
Lohit|लोहित|b|red; the river Brahmaputra
Lochanā|लोचना|g|eye; with lovely eyes
Lokeshwarī|लोकेश्वरी|g|goddess of the world
Lopāmudrā|लोपामुद्रा|g|wife of the sage Agastya`,
  Va: `
Vāsudev|वासुदेव|b|son of Vasudeva; Kṛṣṇa
Vasudev|वसुदेव|b|Kṛṣṇa's father
Vasu|वसु|b|riches; one of the eight bright gods
Vasant|वसंत|b|spring
Vasishṭh|वसिष्ठ|b|most excellent; the sage
Vāsuki|वासुकि|b|king of serpents
Vāsav|वासव|b|Indra
Vallabh|वल्लभ|b|beloved
Vāman|वामन|b|the dwarf avatar of Viṣṇu
Vanamālī|वनमाली|b|wearing a garland of forest flowers; Kṛṣṇa
Vandan|वंदन|b|salutation
Vansh|वंश|b|lineage; bamboo
Vanshī|वंशी|b|flute
Vanshīdhar|वंशीधर|b|flute-bearer; Kṛṣṇa
Varad|वरद|b|giver of boons
Varadarāj|वरदराज|b|king among boon-givers; Viṣṇu at Kāñcī
Vardhan|वर्धन|b|increasing, growth
Vardhamān|वर्धमान|b|growing; Mahāvīra
Varuṇ|वरुण|b|god of the waters
Vareṇya|वरेण्य|b|most excellent, to be chosen
Varishṭh|वरिष्ठ|b|best, eldest
Vatsal|वत्सल|b|affectionate
Vāyu|वायु|b|wind
Vāgīsh|वागीश|b|lord of speech
Vāchaspati|वाचस्पति|b|lord of speech; Bṛhaspati
Vālmīki|वाल्मीकि|b|the poet of the Rāmāyaṇa
Vajra|वज्र|b|thunderbolt; diamond
Vakratuṇḍ|वक्रतुंड|b|of the curved trunk; Gaṇeśa
Vasudhā|वसुधा|g|holder of riches; the earth
Vasundharā|वसुंधरा|g|the earth
Vasumatī|वसुमती|g|rich; the earth
Vāsantī|वासंती|g|of spring
Vāsavī|वासवी|g|daughter of Vāsava; the goddess Kanyakā Parameśvarī
Vallarī|वल्लरी|g|creeper
Vallī|वल्ली|g|creeper; Murugan's consort
Vanajā|वनजा|g|forest-born; a lotus
Vanamālā|वनमाला|g|garland of forest flowers
Vanitā|वनिता|g|woman; beloved
Vandanā|वंदना|g|salutation, worship
Vanditā|वंदिता|g|revered
Varadā|वरदा|g|giver of boons
Varalakshmī|वरलक्ष्मी|g|Lakṣmī who grants boons
Varshā|वर्षा|g|rain; the rainy season
Varshiṇī|वर्षिणी|g|she who showers
Varuṇā|वरुणा|g|a river at Vārāṇasī
Vāruṇī|वारुणी|g|daughter of Varuṇa
Vartikā|वर्तिका|g|wick of a lamp
Vatsalā|वत्सला|g|affectionate
Vāṇī|वाणी|g|speech; Sarasvatī
Vāgdevī|वाग्देवी|g|goddess of speech
Vāgīshwarī|वागीश्वरी|g|goddess of speech
Vaḷarmadi|वळर्मदि|g|waxing Moon|ta|Valarmathi
Vaḍivu|वडिवु|g|form, beauty|ta|Vadivu
Vaḍivēl|वडिवेल|b|the shapely spear; Murugan|ta|Vadivel
Vaḷavan|वळवन|b|lord of fertile land, a Chōḻa title|ta|Valavan`,
  Vi: `
Vijay|विजय|b|victory
Vijayendra|विजयेंद्र|b|lord of victory
Vijetā|विजेता|b|winner
Vikās|विकास|b|blossoming, development
Vikram|विक्रम|b|valour; stride
Vikramāditya|विक्रमादित्य|b|sun of valour
Vikrānt|विक्रांत|b|valiant
Vimal|विमल|b|spotless, pure
Vinay|विनय|b|humility, good conduct
Vināyak|विनायक|b|the leader; Gaṇeśa
Vinīt|विनीत|b|humble, well-trained
Vinamra|विनम्र|b|humble
Vinod|विनोद|b|pleasure, good humour
Vipin|विपिन|b|forest
Vipul|विपुल|b|abundant
Viplav|विप्लव|b|upheaval, revolution
Vīr|वीर|b|hero
Vīrendra|वीरेंद्र|b|lord of heroes
Vīrabhadra|वीरभद्र|b|the fierce hero born of Śiva
Vīresh|वीरेश|b|lord of heroes
Virāj|विराज|b|shining; sovereign
Virāṭ|विराट|b|vast, majestic
Virochan|विरोचन|b|shining; the Sun
Vishāl|विशाल|b|vast, broad
Vishākh|विशाख|b|a name of Skanda
Vishesh|विशेष|b|special, distinct
Vishṇu|विष्णु|b|the all-pervading; the Preserver
Vishwa|विश्व|b|the universe; all
Vishwanāth|विश्वनाथ|b|lord of the universe; Śiva
Vishwās|विश्वास|b|trust, faith
Vishwajīt|विश्वजीत|b|conqueror of the world
Vishwāmitra|विश्वामित्र|b|friend of all; the sage
Vishwambhar|विश्वंभर|b|sustainer of the universe
Vishweshwar|विश्वेश्वर|b|lord of the universe
Vishwarūp|विश्वरूप|b|having all forms
Vishrut|विश्रुत|b|renowned
Vidyut|विद्युत|b|lightning
Vidyādhar|विद्याधर|b|bearer of knowledge; a celestial being
Vidyāsāgar|विद्यासागर|b|ocean of learning
Vidyāpati|विद्यापति|b|lord of learning
Vidur|विदुर|b|wise; the counsellor of the Mahābhārata
Vidhu|विधु|b|the Moon
Vidit|विदित|b|known
Vihān|विहान|b|dawn, morning|hi
Vihang|विहंग|b|sky-goer; bird
Vihārī|विहारी|b|one who sports; Kṛṣṇa
Vilās|विलास|b|play, grace, charm
Vilochan|विलोचन|b|eye
Vibhu|विभु|b|all-pervading; mighty
Vibhav|विभव|b|riches, power
Vibhās|विभास|b|shining; a morning rāga
Vibhor|विभोर|b|absorbed, rapt|hi
Vivek|विवेक|b|discernment
Vivekānand|विवेकानंद|b|joy of discernment
Vivasvān|विवस्वान|b|the brilliant one; the Sun
Viṭṭhal|विट्ठल|b|Viṭhobā of Paṇḍharpur|mr|Vitthal
Vijayā|विजया|g|victorious; a name of Durgā
Vijayalakshmī|विजयलक्ष्मी|g|Lakṣmī of victory
Vimalā|विमला|g|spotless, pure
Vinayā|विनया|g|humility, good conduct
Vinītā|विनीता|g|humble, well-trained
Vinatā|विनता|g|humble; mother of Garuḍa
Vinodinī|विनोदिनी|g|cheerful
Vipulā|विपुला|g|abundant; the earth
Vipāshā|विपाशा|g|unfettered; the river Beas
Vishākhā|विशाखा|g|branched; the sixteenth birth star
Vishālākshī|विशालाक्षी|g|wide-eyed; the goddess at Kāśī
Vishṇupriyā|विष्णुप्रिया|g|beloved of Viṣṇu; Lakṣmī
Vishruti|विश्रुति|g|fame
Vidyā|विद्या|g|knowledge, learning
Vidushī|विदुषी|g|learned woman
Vidhi|विधि|g|rule, method; destiny
Viditā|विदिता|g|known
Vilāsinī|विलासिनी|g|graceful, playful woman
Vīṇā|वीणा|g|the vīṇā, the lute of Sarasvatī
Vīṇāpāṇi|वीणापाणि|g|vīṇā in hand; Sarasvatī
Vibhā|विभा|g|light, lustre
Vibhūti|विभूति|g|glory, power; sacred ash
Vibhāvarī|विभावरी|g|starry night
Vitastā|वितस्ता|g|the river Jhelum`,
  Ve: `
Ved|वेद|b|sacred knowledge
Vedānt|वेदांत|b|the end of the Veda; the teaching of the Upaniṣads
Vedāng|वेदांग|b|a limb of the Veda
Vedavyās|वेदव्यास|b|Vyāsa, arranger of the Vedas
Vedprakāsh|वेदप्रकाश|b|light of the Veda
Veṇu|वेणु|b|flute; bamboo
Veṇugopāl|वेणुगोपाल|b|the cowherd with the flute; Kṛṣṇa
Venkaṭ|वेंकट|b|the sacred hill of Tirumala|te
Venkaṭesh|वेंकटेश|b|lord of Veṅkaṭa; Viṣṇu|te
Venkaṭeshwar|वेंकटेश्वर|b|lord of Veṅkaṭa; Viṣṇu|te
Venkaṭaramaṇ|वेंकटरमण|b|delight of Veṅkaṭa; Viṣṇu|te
Vēmana|वेमना|b|name of the Telugu poet-saint|te
Vaibhav|वैभव|b|splendour, prosperity
Vaidyanāth|वैद्यनाथ|b|lord of physicians; Śiva
Vaikunṭh|वैकुंठ|b|Viṣṇu's abode
Vaidūrya|वैदूर्य|b|cat's-eye gem
Vaishvānar|वैश्वानर|b|belonging to all; fire
Vēl|वेल|b|the spear of Murugan|ta
Vēlan|वेलन|b|spear-bearer; Murugan|ta
Vēlmurugan|वेलमुरुगन|b|Murugan with the spear|ta
Vēlāyudham|वेलायुधम|b|armed with the spear; Murugan|ta
Veṭri|वेट्रि|b|victory|ta|Vetri
Veṭrivēl|वेट्रिवेल|b|the victorious spear|ta|Vetrivel
Veṭriselvan|वेट्रिसेल्वन|b|son of victory|ta|Vetriselvan
Vedā|वेदा|g|sacred knowledge
Vedikā|वेदिका|g|altar
Vedavatī|वेदवती|g|learned in the Veda
Vedashrī|वेदश्री|g|glory of the Veda
Veṇī|वेणी|g|braid of hair; a stream
Venkaṭalakshmī|वेंकटलक्ष्मी|g|Lakṣmī of Veṅkaṭa|te
Vennela|वेन्नेला|g|moonlight|te
Veṇṇilā|वेण्णिला|g|the white Moon; moonlight|ta|Vennila
Vēdavalli|वेदवल्ली|g|creeper of the Veda; Lakṣmī|ta
Vaibhavī|वैभवी|g|splendour, prosperity
Vaidehī|वैदेही|g|princess of Videha; Sītā
Vaishālī|वैशाली|g|the ancient city of Vaiśālī
Vaishṇavī|वैष्णवी|g|the power of Viṣṇu; his devotee
Vaijayantī|वैजयंती|g|garland of victory; Viṣṇu's garland
Vaishākhī|वैशाखी|g|the full moon of Vaiśākha; the spring harvest festival
Vaigai|वैगै|g|the river of Madurai|ta`,
  Ya: `
Yash|यश|b|fame, glory
Yashwant|यशवंत|b|famous, glorious
Yashpāl|यशपाल|b|protector of fame
Yashovardhan|यशोवर्धन|b|increaser of fame
Yashodhar|यशोधर|b|bearer of fame
Yashrāj|यशराज|b|king of fame
Yādav|यादव|b|descendant of Yadu; Kṛṣṇa
Yadu|यदु|b|ancestor of Kṛṣṇa's clan
Yadunandan|यदुनंदन|b|joy of the Yadus; Kṛṣṇa
Yadunāth|यदुनाथ|b|lord of the Yadus; Kṛṣṇa
Yaduvīr|यदुवीर|b|hero of the Yadus; Kṛṣṇa
Yajña|यज्ञ|b|sacrifice, offering|sa|Yagya
Yajñesh|यज्ञेश|b|lord of the sacrifice|sa|Yagyesh
Yājñavalkya|याज्ञवल्क्य|b|the sage of the Bṛhadāraṇyaka Upaniṣad|sa|Yagyavalkya
Yajat|यजत|b|worthy of worship
Yati|यति|b|ascetic
Yatīndra|यतींद्र|b|lord of ascetics
Yatīsh|यतीश|b|lord of ascetics
Yathārth|यथार्थ|b|true to fact, real
Yashasvī|यशस्वी|e|glorious, successful
Yāzh|याळ|e|the ancient Tamil harp|ta
Yashodā|यशोदा|g|giver of fame; Kṛṣṇa's foster mother
Yashodharā|यशोधरा|g|bearer of fame; the Buddha's wife
Yashasvinī|यशस्विनी|g|glorious
Yamunā|यमुना|g|the river Yamunā
Yamī|यमी|g|twin sister of Yama; the Yamunā
Yāminī|यामिनी|g|night
Yātrā|यात्रा|g|journey
Yājñasenī|याज्ञसेनी|g|daughter of Yajñasena; Draupadī|sa|Yagyaseni
Yāzhini|याळिनी|g|of the yāzh, the ancient Tamil harp|ta
Yāzhmozhi|याळमोळि|g|whose speech is like the harp|ta`,
  Yu: `
Yuvrāj|युवराज|b|crown prince
Yuvan|युवन|b|young
Yug|युग|b|an age of the world
Yugal|युगल|b|a pair
Yugandhar|युगंधर|b|bearer of the age
Yudhishṭhir|युधिष्ठिर|b|steady in battle; the eldest Pāṇḍava
Yudhājit|युधाजित|b|victor in battle
Yukti|युक्ति|g|skill, reasoning; union
Yuktā|युक्ता|g|joined; skilled
Yūthikā|यूथिका|g|a kind of jasmine`,
  Yo: `
Yogesh|योगेश|b|lord of yoga
Yogeshwar|योगेश्वर|b|lord of yoga; Kṛṣṇa
Yogendra|योगेंद्र|b|lord of yoga
Yogī|योगी|b|one who practises yoga
Yogānand|योगानंद|b|bliss of yoga
Yogirāj|योगिराज|b|king of yogis
Yogeshwarī|योगेश्वरी|g|goddess of yoga
Yoginī|योगिनी|g|woman who practises yoga
Yogamāyā|योगमाया|g|the Lord's power of illusion; Durgā
Yojanā|योजना|g|plan
Yoshitā|योषिता|g|woman`,
  Bha: `
Bharat|भरत|b|sustainer; Rāma's brother
Bhārat|भारत|b|India; descendant of Bharata
Bhagat|भगत|b|devotee|hi
Bhagavān|भगवान|b|the blessed Lord
Bhagīrath|भगीरथ|b|the king who brought down the Gaṅgā
Bhāgya|भाग्य|b|fortune
Bhadra|भद्र|b|auspicious, good
Bharadwāj|भरद्वाज|b|the sage; skylark
Bhārgav|भार्गव|b|descendant of Bhṛgu
Bhāskar|भास्कर|b|light-maker; the Sun
Bhānu|भानु|b|ray of light; the Sun
Bhavya|भव्य|b|grand, splendid
Bhav|भव|b|existence; Śiva
Bhavesh|भवेश|b|lord of existence; Śiva
Bhālachandra|भालचंद्र|b|with the Moon on his brow
Bhaktavatsal|भक्तवत्सल|b|loving to devotees
Bhāratī|भारती|g|speech; a name of Sarasvatī
Bhagavatī|भगवती|g|the blessed goddess
Bhāgīrathī|भागीरथी|g|the Gaṅgā
Bhāgyalakshmī|भाग्यलक्ष्मी|g|Lakṣmī of good fortune
Bhāgyashrī|भाग्यश्री|g|blessed with fortune
Bhakti|भक्ति|g|devotion
Bhadrā|भद्रा|g|auspicious, good
Bhārgavī|भार्गवी|g|daughter of Bhṛgu; Lakṣmī
Bhānumatī|भानुमती|g|radiant
Bhānupriyā|भानुप्रिया|g|dear to the Sun
Bhavyā|भव्या|g|grand, splendid
Bhavānī|भवानी|g|consort of Bhava; Pārvatī
Bhavatāriṇī|भवतारिणी|g|she who carries across worldly existence
Bhāvanā|भावना|g|feeling, contemplation
Bhāminī|भामिनी|g|radiant, spirited woman
Bhāmā|भामा|g|a spirited woman; Satyabhāmā
Bharaṇī|भरणी|g|bearing; the second birth star`,
  Bhi: `
Bhīm|भीम|b|formidable; the second Pāṇḍava
Bhīmsen|भीमसेन|b|having a formidable army; Bhīma
Bhīshma|भीष्म|b|formidable; the grandsire of the Kurus
Bhīmāshankar|भीमाशंकर|b|Śiva at the source of the Bhīmā`,
  Bhu: `
Bhuvan|भुवन|b|the world
Bhuvanesh|भुवनेश|b|lord of the world
Bhuvaneshwar|भुवनेश्वर|b|lord of the world
Bhūpāl|भूपाल|b|protector of the earth; king
Bhūpati|भूपति|b|lord of the earth; king
Bhūpendra|भूपेंद्र|b|king of kings
Bhūpesh|भूपेश|b|lord of the earth; king
Bhūshaṇ|भूषण|b|ornament
Bhūdev|भूदेव|b|a god on earth
Bhuvanā|भुवना|g|the world
Bhuvaneshwarī|भुवनेश्वरी|g|goddess of the worlds
Bhūmi|भूमि|g|the earth
Bhūmikā|भूमिका|g|ground; a role; preface
Bhūmijā|भूमिजा|g|born of the earth; Sītā
Bhūdevī|भूदेवी|g|the Earth goddess
Bhūpālī|भूपाली|g|an evening rāga`,
  Dha: `
Dhanush|धनुष|b|bow
Dhananjay|धनंजय|b|winner of riches; Arjuna
Dhanvantari|धन्वंतरि|b|the divine physician
Dhanesh|धनेश|b|lord of riches
Dhanrāj|धनराज|b|king of riches
Dhanapāl|धनपाल|b|guardian of riches
Dharma|धर्म|b|right order, duty
Dharmendra|धर्मेंद्र|b|lord of dharma
Dharmesh|धर्मेश|b|lord of dharma
Dharmarāj|धर्मराज|b|king of dharma; Yudhiṣṭhira
Dharmapāl|धर्मपाल|b|protector of dharma
Dharmavīr|धर्मवीर|b|hero of dharma
Dharaṇīdhar|धरणीधर|b|bearer of the earth
Dhaval|धवल|b|pure white
Dhanalakshmī|धनलक्ष्मी|g|Lakṣmī of riches
Dhanyā|धन्या|g|blessed, fortunate
Dhanashrī|धनश्री|g|glory of riches; a rāga
Dhanishṭhā|धनिष्ठा|g|richest; the twenty-third birth star
Dharā|धरा|g|the earth
Dharaṇī|धरणी|g|the bearer; the earth
Dharitrī|धरित्री|g|the earth
Dhāriṇī|धारिणी|g|she who bears; the earth
Dhārā|धारा|g|stream, flow
Dhāraṇā|धारणा|g|concentration, holding steady
Dhātrī|धात्री|g|nurse, foster mother; the earth
Dharmishṭhā|धर्मिष्ठा|g|most devoted to dharma`,
  Pha: `
Phālgun|फाल्गुन|b|the month of Phālguna; a name of Arjuna
Phaṇi|फणि|b|the hooded one; serpent
Phaṇīndra|फणींद्र|b|king of serpents; Śeṣa
Phaṇibhūshaṇ|फणिभूषण|b|adorned with serpents; Śiva
Phālgunī|फाल्गुनी|g|of the Phalgunī stars; the full moon of Phālguna`,
  Bhe: `
Bhairav|भैरव|b|the fearsome form of Śiva
Bhairavī|भैरवी|g|the fierce goddess; a morning rāga`,
  Bho: `
Bholā|भोला|b|simple, guileless; Śiva|hi
Bholānāth|भोलानाथ|b|the guileless lord; Śiva|hi
Bhoj|भोज|b|bountiful; the scholar-king
Bhojrāj|भोजराज|b|king Bhoja
Bhaumik|भौमिक|b|of the earth`,
  Ja: `
Jay|जय|b|victory
Jayant|जयंत|b|victorious; Indra's son
Jayadev|जयदेव|b|god of victory; the poet of the Gītagovinda
Jayendra|जयेंद्र|b|lord of victory
Jayesh|जयेश|b|lord of victory
Jayaprakāsh|जयप्रकाश|b|light of victory
Jayarām|जयराम|b|victory to Rāma
Jayasimha|जयसिंह|b|lion of victory
Jayavardhan|जयवर्धन|b|increaser of victory
Jaypāl|जयपाल|b|protector of victory
Jaydīp|जयदीप|b|lamp of victory
Jaywant|जयवंत|b|victorious|mr
Jagdīsh|जगदीश|b|lord of the world
Jagannāth|जगन्नाथ|b|lord of the world; Viṣṇu at Purī
Jagat|जगत|b|the world
Jagmohan|जगमोहन|b|enchanter of the world; Kṛṣṇa
Jagjīt|जगजीत|b|conqueror of the world|pa
Jagapati|जगपति|b|lord of the world
Janak|जनक|b|father; king of Videha
Janārdan|जनार्दन|b|a name of Viṣṇu
Janmejay|जनमेजय|b|a Kuru king, Arjuna's great-grandson
Jalaj|जलज|b|water-born; lotus
Jalad|जलद|b|giver of water; cloud
Jaladhi|जलधि|b|ocean
Jaṭādhar|जटाधर|b|bearer of matted locks; Śiva
Jaswant|जसवंत|b|famous|hi
Javāhar|जवाहर|b|jewel|ur
Jayā|जया|g|victorious; a name of Durgā
Jayantī|जयंती|g|victorious; a day of celebration
Jayashrī|जयश्री|g|glory of victory
Jayalakshmī|जयलक्ष्मी|g|Lakṣmī of victory
Jayamālā|जयमाला|g|garland of victory
Jayitā|जयिता|g|victorious
Jagdambā|जगदंबा|g|mother of the world
Jāgṛti|जागृति|g|awakening
Jānakī|जानकी|g|daughter of Janaka; Sītā
Jāhnavī|जाह्नवी|g|daughter of Jahnu; the Gaṅgā
Jāmbavatī|जांबवती|g|daughter of Jāmbavān; a queen of Kṛṣṇa
Jalajā|जलजा|g|water-born; lotus
Jananī|जननी|g|mother
Jamunā|जमुना|g|the river Yamunā|hi`,
  Ji: `
Jitendra|जितेंद्र|b|conqueror of Indra
Jitesh|जितेश|b|lord of victory
Jīt|जीत|b|victory|hi
Jīvan|जीवन|b|life
Jīv|जीव|b|living being, soul
Jīvānand|जीवानंद|b|joy of life
Jishṇu|जिष्णु|b|victorious; Arjuna
Jinendra|जिनेंद्र|b|lord of the Jinas
Jīmūt|जीमूत|b|cloud
Jīmūtavāhan|जीमूतवाहन|b|cloud-borne; the selfless prince of the Nāgānanda
Jijñāsā|जिज्ञासा|g|desire to know, curiosity|sa|Jigyasa
Jīvikā|जीविका|g|livelihood
Jiyā|जिया|g|heart, life|hi`,
  Khu: `
Khushāl|खुशाल|b|happy, prosperous|ur
Khushwant|खुशवंत|b|happy, prosperous|pa
Khushī|खुशी|g|happiness|ur
Khushbū|खुशबू|g|fragrance|ur|Khushboo`,
  Khe: `
Khem|खेम|b|well-being|hi`,
  Ga: `
Gaṇesh|गणेश|b|lord of the hosts
Gaṇapati|गणपति|b|lord of the hosts; Gaṇeśa
Gaṇanāth|गणनाथ|b|lord of the hosts
Gajānan|गजानन|b|elephant-faced; Gaṇeśa
Gajendra|गजेंद्र|b|king of elephants
Gagan|गगन|b|sky
Gaganadīp|गगनदीप|b|lamp of the sky|pa|Gagandeep
Gangādhar|गंगाधर|b|bearer of the Gaṅgā; Śiva
Gāngeya|गांगेय|b|son of Gaṅgā; Bhīṣma
Gandharv|गंधर्व|b|celestial musician
Garuḍ|गरुड|b|the eagle mount of Viṣṇu
Garg|गर्ग|b|an ancient sage
Gadādhar|गदाधर|b|mace-bearer; Viṣṇu
Gahan|गहन|b|deep
Gambhīr|गंभीर|b|deep, serious
Gangā|गंगा|g|the river Gaṅgā
Gangotrī|गंगोत्री|g|source of the Gaṅgā
Gajalakshmī|गजलक्ष्मी|g|Lakṣmī with the elephants
Garimā|गरिमा|g|dignity, weight
Gārgī|गार्गी|g|the woman philosopher of the Upaniṣads
Gāyatrī|गायत्री|g|the sacred Vedic verse and its metre
Gāthā|गाथा|g|song, verse
Gānapriyā|गानप्रिया|g|fond of song
Gati|गति|g|movement, path`,
  Gi: `
Giri|गिरि|b|mountain
Girīsh|गिरीश|b|lord of the mountain; Śiva|sa|Girish
Giridhar|गिरिधर|b|lifter of the mountain; Kṛṣṇa
Giridhārī|गिरिधारी|b|lifter of the mountain; Kṛṣṇa
Girirāj|गिरिराज|b|king of mountains
Girīndra|गिरींद्र|b|lord of mountains
Girivar|गिरिवर|b|best of mountains
Gīt|गीत|b|song
Girijā|गिरिजा|g|mountain-born; Pārvatī
Girinandinī|गिरिनंदिनी|g|daughter of the mountain; Pārvatī
Giribālā|गिरिबाला|g|daughter of the mountain
Gītā|गीता|g|song; the Bhagavadgītā
Gītānjali|गीतांजलि|g|offering of songs
Gītikā|गीतिका|g|little song`,
  Gu: `
Guru|गुरु|b|teacher; weighty; Jupiter
Gurudatt|गुरुदत्त|b|given by the teacher
Gurudev|गुरुदेव|b|the teacher as god
Gurunāth|गुरुनाथ|b|the teacher as lord
Gurucharaṇ|गुरुचरण|b|the teacher's feet
Guruprasād|गुरुप्रसाद|b|grace of the teacher
Gurumūrti|गुरुमूर्ति|b|the teacher embodied; Dakṣiṇāmūrti
Gurusharaṇ|गुरुशरण|b|refuge in the teacher
Gurdīp|गुरदीप|b|lamp of the Guru|pa
Gurprīt|गुरप्रीत|e|love of the Guru|pa|Gurpreet
Guṇavant|गुणवंत|b|virtuous
Guṇanidhi|गुणनिधि|b|treasure of virtues
Guṇākar|गुणाकर|b|mine of virtues
Guṇashekhar|गुणशेखर|b|crest of virtues
Guha|गुह|b|the hidden one; Skanda
Gulshan|गुलशन|b|rose garden|ur
Gulāb|गुलाब|e|rose|ur
Guṇavatī|गुणवती|g|virtuous
Guṇasundarī|गुणसुंदरी|g|beautiful in virtue
Gunjan|गुंजन|e|humming of bees
Gunjā|गुंजा|g|the red-and-black rosary pea`,
  Go: `
Gopāl|गोपाल|b|protector of cows; Kṛṣṇa
Gopīnāth|गोपीनाथ|b|lord of the gopīs; Kṛṣṇa
Gopesh|गोपेश|b|lord of the cowherds; Kṛṣṇa
Govind|गोविंद|b|finder of cows; Kṛṣṇa
Govardhan|गोवर्धन|b|increaser of cows; the hill Kṛṣṇa lifted
Gokul|गोकुल|b|the cowherd village of Kṛṣṇa's childhood
Gorakh|गोरख|b|protector of cows; Gorakhnāth|hi
Gautam|गौतम|b|descendant of Gotama; the Buddha's family name
Gaurav|गौरव|b|honour, dignity
Gaurāng|गौरांग|b|fair-limbed; Caitanya
Gaurīsh|गौरीश|b|lord of Gaurī; Śiva
Gaurīshankar|गौरीशंकर|b|Gaurī and Śiva
Gaurīnandan|गौरीनंदन|b|son of Gaurī; Gaṇeśa
Gopī|गोपी|e|cowherd; cowherd girl
Gopikā|गोपिका|g|cowherd girl
Gomatī|गोमती|g|rich in cows; the river
Godāvarī|गोदावरी|g|the river Godāvarī
Godā|गोदा|g|giver of cows; a name of Āṇḍāḷ
Gaurī|गौरी|g|fair; Pārvatī
Gautamī|गौतमी|g|a woman of Gotama's line; the river Godāvarī`,
  Sa: `
Sāgar|सागर|b|ocean
Sahadev|सहदेव|b|with the gods; the youngest Pāṇḍava
Sahaj|सहज|b|natural, innate
Sāhil|साहिल|b|shore|ur
Sāhas|साहस|b|courage
Sāket|साकेत|b|Ayodhyā
Samar|समर|b|battle
Samarth|समर्थ|b|capable
Samīr|समीर|b|breeze
Sampat|संपत|b|riches, success
Samudra|समुद्र|b|ocean
Samrāṭ|सम्राट|b|emperor
Sambhav|संभव|b|possible; birth
Samarpaṇ|समर्पण|b|dedication, offering
Sanātan|सनातन|b|eternal
Sanjay|संजय|b|wholly victorious; Dhṛtarāṣṭra's charioteer
Sanjīv|संजीव|b|giving life
Sandīp|संदीप|b|kindling, lighting
Sangam|संगम|b|confluence
Sangīt|संगीत|b|music
Sankalp|संकल्प|b|resolve
Sankarshaṇ|संकर्षण|b|a name of Balarāma
Sanket|संकेत|b|sign, signal
Santosh|संतोष|b|contentment
Sanchit|संचित|b|gathered
Saptarshi|सप्तर्षि|b|the seven sages; the Great Bear
Saral|सरल|b|straightforward, simple
Sārang|सारंग|b|the spotted deer; a midday rāga
Sārthak|सार्थक|b|meaningful
Sārānsh|सारांश|b|essence, summary
Sarvesh|सर्वेश|b|lord of all
Sarveshwar|सर्वेश्वर|b|lord of all
Sarvajña|सर्वज्ञ|b|all-knowing|sa|Sarvagya
Sarvadaman|सर्वदमन|b|subduer of all; Bharata, son of Śakuntalā
Satīsh|सतीश|b|lord of Satī; Śiva|sa|Satish
Satya|सत्य|b|truth
Satyam|सत्यम|b|truth
Satyajit|सत्यजित|b|victorious by truth
Satyakām|सत्यकाम|b|lover of truth
Satyavān|सत्यवान|b|truthful; Sāvitrī's husband
Satyendra|सत्येंद्र|b|lord of truth
Satyanārāyaṇ|सत्यनारायण|b|Nārāyaṇa as truth
Satyaprakāsh|सत्यप्रकाश|b|light of truth
Satyavrat|सत्यव्रत|b|vowed to truth
Sāttvik|सात्त्विक|b|pure, of the quality of goodness|sa|Satvik
Sātyaki|सात्यकि|b|a Yādava hero, friend of Kṛṣṇa
Sadānand|सदानंद|b|ever joyful
Sadāshiv|सदाशिव|b|ever auspicious; Śiva
Sachchidānand|सच्चिदानंद|b|being, consciousness and bliss
Sajjan|सज्जन|b|good man
Savyasāchī|सव्यसाची|b|the ambidextrous archer; Arjuna
Sāmbashiva|सांबशिव|b|Śiva with the Mother
Sāvan|सावन|b|the monsoon month|hi
Saravaṇan|सरवणन|b|born in the reed thicket; Murugan|ta
Saroj|सरोज|e|lake-born; lotus
Savitā|सविता|e|the Sun as the one who sets all in motion
Sāgarikā|सागरिका|g|of the ocean
Sakhī|सखी|g|friend
Sākshī|साक्षी|g|witness
Samīkshā|समीक्षा|g|close look, review
Samatā|समता|g|evenness, equality
Samidhā|समिधा|g|kindling for the sacred fire
Sampadā|संपदा|g|riches
Samṛddhi|समृद्धि|g|prosperity
Samyuktā|संयुक्ता|g|united; Pṛthvīrāj's queen
Sanchitā|संचिता|g|gathered
Sandhyā|संध्या|g|twilight
Sangītā|संगीता|g|music
Sanghamitrā|संघमित्रा|g|friend of the Saṅgha; Aśoka's daughter
Sanjīvanī|संजीवनी|g|the life-restoring herb
Sannidhi|सन्निधि|g|nearness; the sanctum
Sanskṛti|संस्कृति|g|culture
Santoshī|संतोषी|g|contented
Sapnā|सपना|g|dream|hi
Sarasvatī|सरस्वती|g|rich in waters; goddess of learning
Saralā|सरला|g|straightforward, simple
Sarayū|सरयू|g|the river of Ayodhyā
Saritā|सरिता|g|river
Sarojā|सरोजा|g|lotus
Sarojinī|सरोजिनी|g|lotus pond
Sarvamangalā|सर्वमंगला|g|all-auspicious; Durgā
Sasmitā|सस्मिता|g|smiling
Satī|सती|g|the true one; Śiva's first consort
Satyā|सत्या|g|truthful
Satyavatī|सत्यवती|g|truthful
Satyabhāmā|सत्यभामा|g|a queen of Kṛṣṇa
Sāvitrī|सावित्री|g|of the Sun; the wife who won her husband back from Yama
Sādhanā|साधना|g|spiritual practice
Sādhvī|साध्वी|g|virtuous woman
Sārikā|सारिका|g|myna bird
Salonī|सलोनी|g|charming, lovely|hi
Sāyalī|सायली|g|a white jasmine|mr`,
  Si: `
Siddhārth|सिद्धार्थ|b|one who has reached his aim; the Buddha
Siddh|सिद्ध|b|accomplished
Siddhānt|सिद्धांत|b|settled principle
Siddhesh|सिद्धेश|b|lord of the accomplished
Siddheshwar|सिद्धेश्वर|b|lord of the accomplished
Siddhivināyak|सिद्धिविनायक|b|Gaṇeśa who grants success
Simha|सिंह|b|lion
Sītārām|सीताराम|b|Sītā and Rāma
Siyārām|सियाराम|b|Sītā and Rāma|hi
Sitānshu|सितांशु|b|white-rayed; the Moon
Singāravēlan|सिंगारवेलन|b|the handsome spear-bearer; Murugan|ta
Sindhu|सिंधु|e|river, sea; the Indus
Sītā|सीता|g|furrow; Rāma's queen
Siyā|सिया|g|Sītā, as spoken|hi
Siddhi|सिद्धि|g|accomplishment, success
Siddheshwarī|सिद्धेश्वरी|g|goddess of the accomplished
Sindhujā|सिंधुजा|g|ocean-born; Lakṣmī
Sīmā|सीमा|g|boundary, limit
Sīmantinī|सीमंतिनी|g|woman
Sitārā|सितारा|g|star|ur
Simran|सिमरन|g|remembrance of God|pa
Sirī|सिरी|g|riches; Lakṣmī, the Telugu form of Śrī|te
Sirīshā|सिरीषा|g|the śirīṣa blossom, as said in Telugu|te|Sirisha`,
  Su: `
Subhāsh|सुभाष|b|well-spoken
Subodh|सुबोध|b|good understanding
Subrahmaṇya|सुब्रह्मण्य|b|dear to the holy; Skanda
Subāhu|सुबाहु|b|strong-armed
Subhag|सुभग|b|fortunate, lovely
Sudhākar|सुधाकर|b|mine of nectar; the Moon
Sudhānshu|सुधांशु|b|nectar-rayed; the Moon
Sudhīr|सुधीर|b|steadfast, wise
Sudarshan|सुदर्शन|b|good to look at; Viṣṇu's discus
Sudāmā|सुदामा|b|Kṛṣṇa's poor friend
Sudīp|सुदीप|b|bright lamp
Sugam|सुगम|b|easy to reach
Sugat|सुगत|b|well-gone; the Buddha
Sugrīv|सुग्रीव|b|fine-necked; king of the monkeys
Suhās|सुहास|b|of lovely smile
Suhṛd|सुहृद|b|good-hearted friend
Sujit|सुजीत|b|well victorious
Sujay|सुजय|b|great victory
Sujan|सुजन|b|good person
Sukh|सुख|b|happiness
Sukhdev|सुखदेव|b|god of happiness
Sukumār|सुकुमार|b|very tender
Suketu|सुकेतु|b|of bright banner
Sukānt|सुकांत|b|very lovely
Sumant|सुमंत|b|of good counsel; Daśaratha's minister
Sumedh|सुमेध|b|of good intelligence
Sumitra|सुमित्र|b|good friend
Sumukh|सुमुख|b|fair-faced; Gaṇeśa
Sumiran|सुमिरन|b|remembrance|hi
Sundar|सुंदर|b|beautiful
Sundaram|सुंदरम|b|beauty
Sundaresh|सुंदरेश|b|the beautiful lord; Śiva at Madurai
Sunīl|सुनील|b|deep blue
Suprabhāt|सुप्रभात|b|fair dawn
Suprīt|सुप्रीत|b|well pleased; beloved
Surendra|सुरेंद्र|b|lord of the gods; Indra
Suresh|सुरेश|b|lord of the gods
Sureshwar|सुरेश्वर|b|lord of the gods
Suramya|सुरम्य|b|very charming
Sūrya|सूर्य|b|the Sun
Sūryakānt|सूर्यकांत|b|sunstone
Sūryaprakāsh|सूर्यप्रकाश|b|light of the Sun
Sūraj|सूरज|b|the Sun|hi
Sūrdās|सूरदास|b|servant of the Sun; the blind saint-poet
Sūri|सूरि|b|wise one, scholar
Sushīl|सुशील|b|of good character
Sushānt|सुशांत|b|very calm
Sushrut|सुश्रुत|b|well heard; the ancient surgeon
Suvarṇ|सुवर्ण|b|gold; of good colour
Suvīr|सुवीर|b|great hero
Suvrat|सुव्रत|b|of good vows
Suyash|सुयश|b|good fame
Suyog|सुयोग|b|good conjunction, opportunity
Sudhanvā|सुधन्वा|b|good archer
Suman|सुमन|e|flower; good-minded
Subhadrā|सुभद्रा|g|very auspicious; Kṛṣṇa's sister
Subhāshiṇī|सुभाषिणी|g|sweet-spoken
Suchitrā|सुचित्रा|g|finely pictured, many-coloured
Suchetā|सुचेता|g|of fine mind, attentive
Sudhā|सुधा|g|nectar
Sudhāmayī|सुधामयी|g|full of nectar
Sudīptā|सुदीप्ता|g|very bright
Sugandhā|सुगंधा|g|fragrant
Suguṇā|सुगुणा|g|of good qualities
Suhāsinī|सुहासिनी|g|of lovely smile
Suhānī|सुहानी|g|pleasant|hi
Sujātā|सुजाता|g|well-born
Sukanyā|सुकन्या|g|good maiden; wife of the sage Cyavana
Sukeshī|सुकेशी|g|with lovely hair
Sukhadā|सुखदा|g|giver of happiness
Sukumārī|सुकुमारी|g|very tender
Sukṛti|सुकृति|g|good deed
Sukīrti|सुकीर्ति|g|good fame
Sulabhā|सुलभा|g|easy to reach
Sulakshaṇā|सुलक्षणा|g|with auspicious marks
Sulekhā|सुलेखा|g|of fine lines; fortunate
Sulochanā|सुलोचना|g|with lovely eyes
Sumā|सुमा|g|flower
Sumati|सुमति|g|good mind
Sumedhā|सुमेधा|g|of good intelligence
Sumitrā|सुमित्रा|g|good friend; Lakṣmaṇa's mother
Sumukhī|सुमुखी|g|fair-faced
Sunandā|सुनंदा|g|very pleasing, joyful
Sundarī|सुंदरी|g|beautiful woman
Sunītā|सुनीता|g|well-conducted
Sunīti|सुनीति|g|good conduct; mother of Dhruva
Sunayanā|सुनयना|g|with lovely eyes; Sītā's mother
Sunidhi|सुनिधि|g|good treasure
Sunehrī|सुनहरी|g|golden|hi
Suparṇā|सुपर्णा|g|with beautiful wings or leaves
Supriyā|सुप्रिया|g|much loved
Suprabhā|सुप्रभा|g|of lovely light
Suprīti|सुप्रीति|g|great affection
Surabhi|सुरभि|g|fragrant; the wish-granting cow
Surekhā|सुरेखा|g|of fine lines
Suruchi|सुरुचि|g|good taste; fine lustre
Surūpā|सुरूपा|g|of lovely form
Sushīlā|सुशीला|g|of good character
Sushamā|सुषमा|g|exquisite beauty|sa|Sushma
Susmitā|सुस्मिता|g|of lovely smile
Sutapā|सुतपा|g|of great austerity
Suvarṇā|सुवर्णा|g|golden
Suvāsinī|सुवासिनी|g|fragrant; a married woman held in honour
Sūkti|सूक्ति|g|wise saying
Sukhmanī|सुखमनी|g|jewel of peace; a Sikh scripture|pa
Suḍar|सुडर|g|flame, light|ta|Sudar
Suḍarvizhi|सुडरविळि|g|with eyes like flame|ta|Sudarvizhi
Suḍaroḷi|सुडरोळि|e|radiant light|ta|Sudaroli`,
  Se: `
Senāpati|सेनापति|b|commander of the army; Skanda
Senajit|सेनजित|b|conqueror of armies
Setu|सेतु|b|bridge
Seturāman|सेतुरामन|b|Rāma of the bridge|ta
Selvam|सेल्वम|b|riches|ta
Selvan|सेल्वन|b|prosperous one; son|ta
Selvarāj|सेल्वराज|b|king of riches|ta
Sendil|सेंदिल|b|Murugan of Tiruchendur|ta|Senthil
Saikat|सैकत|b|sandbank
Sevantī|सेवंती|g|chrysanthemum|mr
Saindhavī|सैंधवी|g|of the Sindhu country; a rāga
Selvi|सेल्वी|g|prosperous girl|ta
Selvarānī|सेल्वरानी|g|queen of riches|ta
Sendāmarai|सेंदामरै|g|red lotus|ta|Senthamarai`,
  So: `
Som|सोम|b|the Moon; the sacred drink
Somnāth|सोमनाथ|b|lord of the Moon; Śiva
Somesh|सोमेश|b|lord of the Moon; Śiva
Someshwar|सोमेश्वर|b|lord of the Moon; Śiva
Somdev|सोमदेव|b|the Moon god
Somdatt|सोमदत्त|b|given by the Moon
Somashekhar|सोमशेखर|b|Moon-crested; Śiva
Somasundaram|सोमसुंदरम|b|beautiful as the Moon; Śiva|ta
Sohan|सोहन|b|handsome, charming|hi
Soham|सोहम|b|I am That
Sopān|सोपान|b|stairway, steps
Saumya|सौम्य|b|gentle; Mercury
Saumitra|सौमित्र|b|son of Sumitrā; Lakṣmaṇa
Saurabh|सौरभ|b|fragrance
Saubhāgya|सौभाग्य|b|good fortune
Saumyā|सौम्या|g|gentle, moon-like
Saudāminī|सौदामिनी|g|lightning
Saundaryā|सौंदर्या|g|beauty
Saubhāgyalakshmī|सौभाग्यलक्ष्मी|g|Lakṣmī of good fortune
Somalatā|सोमलता|g|the soma creeper
Sohinī|सोहिनी|g|charming; a rāga|hi
Sonā|सोना|g|gold|hi
Sonal|सोनल|g|golden|gu
Sonālī|सोनाली|g|golden|hi
Sōlai|सोलै|g|grove|ta`,
  Jha: `
Jhankār|झंकार|b|a ringing, tinkling sound
Jharnā|झरना|g|waterfall, spring|hi
Jhalak|झलक|g|glimpse, gleam|hi`,
  Cha: `
Chandra|चंद्र|b|the Moon
Chandrakānt|चंद्रकांत|b|moonstone; beloved of the Moon
Chandrashekhar|चंद्रशेखर|b|Moon-crested; Śiva
Chandramauli|चंद्रमौलि|b|Moon-crowned; Śiva
Chandragupta|चंद्रगुप्त|b|protected by the Moon
Chandrahās|चंद्रहास|b|smile of the Moon
Chandramohan|चंद्रमोहन|b|charming as the Moon
Chandresh|चंद्रेश|b|lord of the Moon; Śiva
Chandan|चंदन|b|sandalwood
Champak|चंपक|b|the champak flower
Charaṇ|चरण|b|feet (of the Lord)
Chāruchandra|चारुचंद्र|b|lovely Moon
Chāruhās|चारुहास|b|of lovely smile
Chakor|चकोर|b|the bird said to live on moonbeams
Chakradhar|चक्रधर|b|discus-bearer; Viṣṇu
Chakrapāṇi|चक्रपाणि|b|discus in hand; Viṣṇu
Chakravartī|चक्रवर्ती|b|universal ruler
Chatur|चतुर|b|clever
Chaturbhuj|चतुर्भुज|b|four-armed; Viṣṇu
Chayan|चयन|b|gathering, selection
Chaman|चमन|b|garden|ur
Chānd|चांद|b|the Moon|hi
Chāru|चारु|e|lovely, graceful
Chanchal|चंचल|e|restless, lively
Chandrakalā|चंद्रकला|g|a digit of the Moon
Chandramukhī|चंद्रमुखी|g|moon-faced
Chandraprabhā|चंद्रप्रभा|g|moonlight
Chandrikā|चंद्रिका|g|moonlight
Chandrāvalī|चंद्रावली|g|a row of moons; a gopī
Chandrabhāgā|चंद्रभागा|g|the river Chandrabhāgā
Chandanā|चंदना|g|sandalwood
Chanchalā|चंचला|g|lightning; Lakṣmī, the restless one
Chaṇḍī|चंडी|g|the fierce goddess
Champā|चंपा|g|the champak flower
Chāmuṇḍā|चामुंडा|g|the goddess who slew Caṇḍa and Muṇḍa
Chārulatā|चारुलता|g|lovely creeper
Chārumatī|चारुमती|g|of lovely mind
Chāruhāsinī|चारुहासिनी|g|of lovely smile
Chārushīlā|चारुशीला|g|of lovely character
Chārvī|चार्वी|g|lovely woman
Chakorī|चकोरी|g|the bird said to live on moonbeams
Chapalā|चपला|g|lightning; swift
Chamelī|चमेली|g|jasmine|hi
Chāndnī|चांदनी|g|moonlight|hi
Chāhat|चाहत|g|longing, love|hi
Chahak|चहक|g|chirping|hi`,
  Chi: `
Chirāg|चिराग|b|lamp|ur
Chiranjīv|चिरंजीव|b|long-lived
Chirāyu|चिरायु|b|long-lived
Chirantan|चिरंतन|b|lasting, ancient
Chitrabhānu|चित्रभानु|b|of bright rays; fire, the Sun
Chitrarath|चित्ररथ|b|of the bright chariot; king of the Gandharvas
Chitrasen|चित्रसेन|b|with a bright army
Chitresh|चित्रेश|b|lord of Chitrā; the Moon
Chitta|चित्त|b|mind
Chittaranjan|चित्तरंजन|b|delighting the mind
Chintan|चिंतन|b|thought, reflection
Chintāmaṇi|चिंतामणि|b|the wish-fulfilling gem
Chinmay|चिन्मय|b|made of pure consciousness
Chidānand|चिदानंद|b|consciousness and bliss
Chidambaram|चिदंबरम|b|the sky of consciousness; Śiva's shrine|ta
Chinnā|चिन्ना|b|little one|te
Chitvan|चितवन|b|glance|hi
Chitrā|चित्रा|g|bright, many-coloured; the fourteenth birth star
Chitralekhā|चित्रलेखा|g|a picture; a nymph skilled in painting
Chitrāngadā|चित्रांगदा|g|with bright armlets; Arjuna's wife
Chitrāngī|चित्रांगी|g|of lovely limbs
Chinmayī|चिन्मयी|g|made of pure consciousness
Chiti|चिति|g|consciousness
Chitkalā|चित्कला|g|a ray of consciousness; the goddess
Chinni|चिन्नी|g|little one|te`,
  Chu: `
Chūḍāmaṇi|चूडामणि|e|crest-jewel`,
  Che: `
Chetan|चेतन|b|conscious, alive
Chetas|चेतस|b|mind, heart
Chaitanya|चैतन्य|b|consciousness
Chaitra|चैत्र|b|the first month of spring
Chennakeshav|चेन्नकेशव|b|beautiful Keśava|te
Chēran|चेरन|b|a Chēra king|ta
Chezhiyan|चेळियन|b|a title of the Pāṇḍya kings|ta
Chellam|चेल्लम|e|darling|ta
Chetanā|चेतना|g|consciousness, awareness
Cheshṭā|चेष्टा|g|effort, endeavour
Chaitālī|चैताली|g|of the month of Caitra
Chaitrī|चैत्री|g|the full moon of Caitra
Chellammā|चेल्लम्मा|g|darling girl|ta`,
  Cho: `
Chōzhan|चोळन|b|a Chōḻa king|ta|Cholan
Chokkalingam|चोक्कलिंगम|b|the beautiful liṅga; Śiva at Madurai|ta
Chokkanāthan|चोक्कनाथन|b|the beautiful lord; Śiva at Madurai|ta`,
  Ni: `
Nikhil|निखिल|b|whole, entire
Nikhilesh|निखिलेश|b|lord of all
Niketan|निकेतन|b|home, abode
Nikunj|निकुंज|b|bower, arbour
Nilay|निलय|b|abode
Nīl|नील|b|blue; sapphire
Nīlesh|नीलेश|b|the blue lord; Kṛṣṇa
Nīlakanṭh|नीलकंठ|b|blue-throated; Śiva
Nīlāmbar|नीलांबर|b|clad in blue; Balarāma
Nīlotpal|नीलोत्पल|b|blue lotus
Nīlkamal|नीलकमल|b|blue lotus
Nīlādri|नीलाद्रि|b|the blue mountain
Nīlamēgham|नीलमेघम|b|dark-blue cloud; Viṣṇu|ta
Nīraj|नीरज|b|water-born; lotus
Nīrav|नीरव|b|silent
Nīrad|नीरद|b|giver of water; cloud
Niranjan|निरंजन|b|spotless, pure
Nirbhay|निर्भय|b|fearless
Nirmal|निर्मल|b|spotless, clean
Nirupam|निरुपम|b|incomparable
Nirvāṇ|निर्वाण|b|liberation, the blowing out
Nirjhar|निर्झर|b|waterfall
Nishānt|निशांत|b|end of night; dawn
Nishīth|निशीथ|b|midnight
Nishikānt|निशिकांत|b|beloved of night; the Moon
Nishchal|निश्चल|b|unmoving, steady
Nishchay|निश्चय|b|resolve, certainty
Nishād|निषाद|b|the seventh note of the scale
Nitya|नित्य|b|eternal
Nityānand|नित्यानंद|b|eternal bliss
Nivās|निवास|b|dwelling
Nivṛtti|निवृत्ति|b|withdrawal, rest; the saint Nivṛttināth|mr
Nimish|निमिष|b|the blink of an eye
Nihār|निहार|b|mist, dew
Nihāl|निहाल|b|delighted, fulfilled|hi
Nipuṇ|निपुण|b|skilful
Nigam|निगम|b|the Veda; sacred tradition
Nidhi|निधि|g|treasure
Nīlā|नीला|g|blue; sapphire
Nīlam|नीलम|g|sapphire|hi
Nīlimā|नीलिमा|g|blueness
Nīlāmbarī|नीलांबरी|g|clad in blue; a rāga
Nīlānjanā|नीलांजना|g|dark as blue collyrium
Nīlavēṇī|नीलवेणी|g|with dark-blue braids
Nīrajā|नीरजा|g|water-born; lotus
Nīrā|नीरा|g|water
Niranjanā|निरंजना|g|spotless, pure
Nirmalā|निर्मला|g|spotless, clean
Nirupamā|निरुपमा|g|incomparable
Nirālī|निराली|g|unlike others, unique|hi
Nishā|निशा|g|night
Nishi|निशि|g|night
Nishṭhā|निष्ठा|g|steadfast devotion
Nishitā|निशिता|g|sharpened, keen
Nīti|नीति|g|right conduct, ethics
Nītā|नीता|g|led, well-guided
Nityā|नित्या|g|eternal; a name of Durgā
Nityashrī|नित्यश्री|g|of lasting grace
Niyati|नियति|g|destiny, order
Niveditā|निवेदिता|g|offered, dedicated
Nimishā|निमिषा|g|the blink of an eye
Nihārikā|निहारिका|g|mist; a nebula
Nittilā|नित्तिला|g|pearl|ta|Nithila
Niraimadi|निरैमदि|g|full Moon|ta|Niraimathi
Nilā|निला|g|the Moon|ta`,
  Nu: `
Nūr|नूर|e|light|ur|Noor
Nūpur|नूपुर|g|anklet
Nūtan|नूतन|e|new`,
  Ne: `
Nemi|नेमि|b|rim of a wheel; the Jain Tīrthaṅkara Nemināth
Naimish|नैमिष|b|the sacred forest of the sages
Naishadh|नैषध|b|king of Niṣadha; Nala
Naitik|नैतिक|b|ethical
Naivedya|नैवेद्य|b|offering of food to the deity
Nēsan|नेसन|b|loving friend|ta
Nēsamaṇi|नेसमणि|e|gem of affection|ta
Nehā|नेहा|g|affection, love|hi
Netrā|नेत्रा|g|eye
Netrāvatī|नेत्रावती|g|the river Netrāvatī
Nainā|नैना|g|eyes|hi`,
  No: `
Naunihāl|नौनिहाल|b|young sapling; child|hi`,
};

// Names that open with a joined sound. The old table has no such syllable, so these are kept out of
// RAW. Naming sites and many astrologers file them by the first consonant and the vowel that follows
// the cluster (Pranav with Pa, Kṛshṇa with Ki, Swāti with Sa); that habit is modern, sources do not
// all agree, and it must never be shown as part of the table. The sound is worked out by openingOf.
// Names opening with ज्ञ (Gyān, Jñāneshwar) are left out: it is said three ways across India.
const JOINED = `
Kshamā|क्षमा|g|forgiveness, patience
Krānti|क्रांति|e|a stride; revolution
Khyāti|ख्याति|g|fame, renown
Kṛshṇa|कृष्ण|b|dark; the beloved god Kṛṣṇa
Kṛshṇamūrti|कृष्णमूर्ति|b|the form of Kṛṣṇa
Kṛpāl|कृपाल|b|compassionate|hi
Kṛpānidhi|कृपानिधि|b|treasure of compassion
Kṛtārth|कृतार्थ|b|one whose aim is fulfilled
Kshitij|क्षितिज|b|horizon
Kshitīsh|क्षितीश|b|lord of the earth; king
Kṛshṇā|कृष्णा|g|dark; Draupadī; the river Kṛṣṇā
Kṛshṇaveṇī|कृष्णवेणी|g|dark-braided; the river Kṛṣṇā
Kṛpā|कृपा|g|grace, compassion
Kṛti|कृति|g|a work, creation
Kṛttikā|कृत्तिका|g|the Pleiades; the third birth star|sa|Kritika
Kshiprā|क्षिप्रा|g|swift; the river at Ujjain
Grīshmā|ग्रीष्मा|g|summer
Jwālā|ज्वाला|g|flame
Jyoti|ज्योति|e|light, flame
Jyotirmay|ज्योतिर्मय|b|made of light
Jyotirmayī|ज्योतिर्मयी|g|made of light
Jyotsnā|ज्योत्स्ना|g|moonlight
Jyotikā|ज्योतिका|g|light, little flame
Jyeshṭhā|ज्येष्ठा|g|eldest; the eighteenth birth star
Tyāgarāj|त्यागराज|b|king of renunciation; Śiva at Tiruvārūr
Tryambak|त्र्यंबक|b|three-eyed; Śiva
Trilok|त्रिलोक|b|the three worlds
Trilochan|त्रिलोचन|b|three-eyed; Śiva
Tripurāri|त्रिपुरारि|b|foe of the three cities; Śiva
Trivikram|त्रिविक्रम|b|of the three strides; Viṣṇu
Trinetra|त्रिनेत्र|b|three-eyed; Śiva
Tribhuvan|त्रिभुवन|b|the three worlds
Tṛshā|तृषा|g|thirst, longing
Tṛpti|तृप्ति|g|contentment, fulfilment
Tripurā|त्रिपुरा|g|the goddess of the three cities
Tripurasundarī|त्रिपुरसुंदरी|g|beauty of the three cities; Lalitā
Triveṇī|त्रिवेणी|g|the meeting of three rivers
Trishalā|त्रिशला|g|mother of Mahāvīra
Trinayanī|त्रिनयनी|g|three-eyed; Durgā
Twishā|त्विषा|g|light, splendour
Dwārakānāth|द्वारकानाथ|b|lord of Dvārakā; Kṛṣṇa
Dwij|द्विज|b|twice-born
Dwijendra|द्विजेंद्र|b|chief of the twice-born; the Moon
Droṇ|द्रोण|b|teacher of the Kuru princes
Drupad|द्रुपद|b|king of Pāñcāla, Draupadī's father
Dṛshṭi|दृष्टि|g|sight, vision
Draupadī|द्रौपदी|g|daughter of Drupada; queen of the Pāṇḍavas
Dyuti|द्युति|g|radiance
Dhruv|ध्रुव|b|fixed, constant; the Pole Star
Dhyān|ध्यान|b|meditation
Dhṛti|धृति|g|steadiness, firmness
Dhwani|ध्वनि|g|sound, resonance
Nṛpendra|नृपेंद्र|b|lord of kings
Nṛsimha|नृसिंह|b|man-lion; Viṣṇu's avatar
Pranav|प्रणव|b|the syllable Om
Prakāsh|प्रकाश|b|light
Pratāp|प्रताप|b|glory, valour
Prabhāt|प्रभात|b|dawn
Prabhu|प्रभु|b|lord, master
Prabhākar|प्रभाकर|b|light-maker; the Sun
Pradīp|प्रदीप|b|lamp, light
Pradyumna|प्रद्युम्न|b|the mighty one; Kṛṣṇa's son
Praphull|प्रफुल्ल|b|in full bloom, cheerful|sa|Praful
Prahlād|प्रह्लाद|b|joy; the boy devotee of Viṣṇu
Prajwal|प्रज्वल|b|blazing, bright
Pramod|प्रमोद|b|delight
Prashānt|प्रशांत|b|calm, tranquil
Prasād|प्रसाद|b|grace; a gift from the deity
Prasanna|प्रसन्न|b|clear, pleased, serene
Pratīk|प्रतीक|b|symbol
Pravīṇ|प्रवीण|b|skilled
Prayāg|प्रयाग|b|place of sacrifice; the meeting of Gaṅgā and Yamunā
Prāṇ|प्राण|b|breath of life
Pranay|प्रणय|b|affection, love
Prakhar|प्रखर|b|keen, sharp
Pratyūsh|प्रत्यूष|b|daybreak
Prasūn|प्रसून|b|blossom, flower
Prajāpati|प्रजापति|b|lord of creatures
Pratham|प्रथम|b|first
Prabal|प्रबल|b|very strong
Prabodh|प्रबोध|b|awakening
Prānjal|प्रांजल|e|straightforward, sincere
Prabhā|प्रभा|g|light, radiance
Prabhāvatī|प्रभावती|g|radiant
Pragati|प्रगति|g|progress
Prajñā|प्रज्ञा|g|wisdom, insight|sa|Pragya
Prakṛti|प्रकृति|g|nature
Praṇati|प्रणति|g|bowing, salutation
Prārthanā|प्रार्थना|g|prayer
Prashānti|प्रशांति|g|deep peace
Pratibhā|प्रतिभा|g|brilliance, talent
Pratimā|प्रतिमा|g|image, likeness
Pratīkshā|प्रतीक्षा|g|waiting, expectation
Pratishṭhā|प्रतिष्ठा|g|standing, honour
Pratyūshā|प्रत्यूषा|g|daybreak
Pravīṇā|प्रवीणा|g|skilled
Prāchī|प्राची|g|the east
Prāpti|प्राप्ति|g|attainment
Pṛthu|पृथु|b|broad; the first king
Pṛthvīrāj|पृथ्वीराज|b|king of the earth
Prītam|प्रीतम|b|beloved|hi
Pṛthvī|पृथ्वी|g|the earth
Pṛthā|पृथा|g|Kuntī, mother of the Pāṇḍavas
Prīti|प्रीति|g|affection, joy
Priyā|प्रिया|g|beloved
Priyankā|प्रियंका|g|dear, endearing
Priyadarshinī|प्रियदर्शिनी|g|lovely to look at
Priyamvadā|प्रियंवदा|g|sweet-spoken
Prem|प्रेम|b|love
Premchand|प्रेमचंद|b|moon of love|hi
Premā|प्रेमा|g|love
Premlatā|प्रेमलता|g|creeper of love
Preraṇā|प्रेरणा|g|inspiration|sa|Prerna
Bhramar|भ्रमर|b|bee
Bhṛgu|भृगु|b|the sage Bhṛgu
Bhrāmarī|भ्रामरी|g|the goddess in the form of bees
Mṛdul|मृदुल|b|soft, gentle
Mṛgānk|मृगांक|b|deer-marked; the Moon
Mṛṇāl|मृणाल|e|lotus stalk
Mṛdulā|मृदुला|g|soft, gentle
Mṛṇālinī|मृणालिनी|g|lotus plant
Mṛgnayanī|मृगनयनी|g|doe-eyed
Mṛṇmayī|मृण्मयी|g|made of earth
Vraj|व्रज|b|the cowherd country of Kṛṣṇa's childhood
Vrajesh|व्रजेश|b|lord of Vraja; Kṛṣṇa
Vyās|व्यास|b|the arranger; the sage of the Mahābhārata
Vṛshabh|वृषभ|b|bull; the sign Taurus
Vṛndāvan|वृंदावन|b|the forest of Vṛndā, where Kṛṣṇa grew up
Vṛndā|वृंदा|g|holy basil; a cluster of flowers
Vṛddhi|वृद्धि|g|growth, increase
Vṛshṭi|वृष्टि|g|rain
Vyom|व्योम|b|sky
Vyomesh|व्योमेश|b|lord of the sky
Shravaṇ|श्रवण|b|hearing; the twenty-second birth star; the devoted son
Shyām|श्याम|b|dark; Kṛṣṇa
Shyāmal|श्यामल|b|dark-hued
Shyāmsundar|श्यामसुंदर|b|the dark and beautiful one; Kṛṣṇa
Shraddhā|श्रद्धा|g|faith, trust
Shrāvaṇī|श्रावणी|g|the full moon of the month of Śrāvaṇa
Shravyā|श्रव्या|g|pleasant to hear
Shyāmā|श्यामा|g|dark; a name of Kālī and of Rādhā
Shyāmalā|श्यामला|g|dark-hued; the goddess
Shwetā|श्वेता|g|white, bright
Shrīdhar|श्रीधर|b|bearer of Śrī; Viṣṇu
Shrīkānt|श्रीकांत|b|beloved of Śrī; Viṣṇu
Shrīnivās|श्रीनिवास|b|abode of Śrī; Viṣṇu
Shrīrām|श्रीराम|b|the lord Rāma
Shrīnāth|श्रीनाथ|b|lord of Śrī; Viṣṇu
Shrīpati|श्रीपति|b|husband of Śrī; Viṣṇu
Shrīrang|श्रीरंग|b|the lord of Śrīraṅgam; Viṣṇu
Shrīvatsa|श्रीवत्स|b|the mark on Viṣṇu's chest
Shrīnidhi|श्रीनिधि|e|treasure of good fortune; Viṣṇu
Shrī|श्री|g|radiance, good fortune; Lakṣmī
Shrīdevī|श्रीदेवी|g|the goddess Śrī; Lakṣmī
Shriyā|श्रिया|g|good fortune; Lakṣmī
Shrīvidyā|श्रीविद्या|g|the sacred knowledge of the goddess
Shruti|श्रुति|g|what is heard; the Veda; a musical interval
Shrutakīrti|श्रुतकीर्ति|g|of well-known fame; wife of Śatrughna
Shreyas|श्रेयस|b|the better; the highest good
Shreshṭh|श्रेष्ठ|b|best
Shreyā|श्रेया|g|the better; auspicious
Shlok|श्लोक|b|verse of praise
Swāmī|स्वामी|b|master, lord
Swāmināthan|स्वामिनाथन|b|Murugan as his father's teacher, at Swāmimalai|ta
Swarūp|स्वरूप|b|one's own form, true nature
Swarāj|स्वराज|b|self-rule
Swastik|स्वस्तिक|b|the mark of well-being
Swapnil|स्वप्निल|b|of dreams, dreamy|hi
Swayam|स्वयं|b|oneself, by oneself
Smaraṇ|स्मरण|b|remembrance
Stavan|स्तवन|b|hymn of praise
Sparsh|स्पर्श|b|touch
Spandan|स्पंदन|b|pulse, heartbeat
Skanda|स्कंद|b|the god of war, son of Śiva
Swāti|स्वाति|g|the fifteenth birth star
Swarā|स्वरा|g|musical note
Swarṇā|स्वर्णा|g|golden
Swarṇalatā|स्वर्णलता|g|golden creeper
Swapnā|स्वप्ना|g|dream
Swasti|स्वस्ति|g|well-being, blessing
Swayamprabhā|स्वयंप्रभा|g|shining by her own light
Spandanā|स्पंदना|g|pulse, heartbeat|te
Sravantī|स्रवंती|g|flowing; a river
Sṛjan|सृजन|b|creation
Snigdhā|स्निग्धा|g|tender, affectionate
Smitā|स्मिता|g|smiling
Smṛti|स्मृति|g|memory, remembrance
Sṛshṭi|सृष्टि|g|creation
Sṛjanā|सृजना|g|creation, creativity|te|Srujana
Stuti|स्तुति|g|praise, hymn
Sphūrti|स्फूर्ति|g|liveliness, inspiration
Snehal|स्नेहल|e|affectionate|mr
Snehā|स्नेहा|g|affection
Snehlatā|स्नेहलता|g|creeper of affection
Hṛday|हृदय|b|heart
Hṛshīkesh|हृषीकेश|b|lord of the senses; Viṣṇu
Chyavan|च्यवन|b|the sage restored to youth`;

// Names that begin with B. The table has no Ba: many almanacs read its Va, Vi, Vu, Ve, Vo as
// Ba, Bi, Bu, Be, Bo (ALSO_READ_AS in the engine), and these names are shown under that reading only.
const B_RAW = `
Bālakṛshṇa|बालकृष्ण|b|the child Kṛṣṇa
Bālagopāl|बालगोपाल|b|the child cowherd; Kṛṣṇa
Bālāji|बालाजी|b|Veṅkaṭeśvara of Tirupati
Balarām|बलराम|b|Rāma the strong; Kṛṣṇa's elder brother
Baldev|बलदेव|b|the strong god; Balarāma
Balvant|बलवंत|b|strong
Balbīr|बलबीर|b|strong and brave|pa
Bali|बलि|b|offering; the generous king of the Vāmana story
Badrī|बद्री|b|the jujube tree; Viṣṇu's shrine at Badrīnāth
Badrīnāth|बद्रीनाथ|b|lord of Badrī; Viṣṇu
Bajrang|बजरंग|b|with limbs like the thunderbolt; Hanumān|hi
Bansī|बंसी|b|flute|hi
Bansīdhar|बंसीधर|b|flute-bearer; Kṛṣṇa|hi
Banwārī|बनवारी|b|dweller in the groves; Kṛṣṇa|hi
Basant|बसंत|b|spring|hi
Bādal|बादल|b|cloud|hi
Bahādur|बहादुर|b|brave|ur
Bakul|बकुल|e|the fragrant bakula flower
Bālā|बाला|g|young girl; the goddess as a child
Bānī|बानी|g|speech, word|hi
Barkhā|बरखा|g|rain|hi
Basantī|बसंती|g|of spring|hi
Bahār|बहार|g|spring, bloom|ur
Bimal|बिमल|b|spotless, pure|hi
Bipin|बिपिन|b|forest|hi
Bihārī|बिहारी|b|one who sports; Kṛṣṇa|hi
Bijay|बिजय|b|victory|hi
Bīr|बीर|b|brave, hero|pa
Bīrbal|बीरबल|b|strong hero|hi
Bishan|बिशन|b|Viṣṇu, as spoken|pa
Bilva|बिल्व|b|the bael tree, dear to Śiva
Bindu|बिंदु|g|drop, point
Bindiyā|बिंदिया|g|the dot worn on the forehead|hi
Bimalā|बिमला|g|spotless, pure|hi
Bijlī|बिजली|g|lightning|hi
Bīnā|बीना|g|the vīṇā, the lute|hi
Buddha|बुद्ध|b|the awakened one
Budh|बुध|b|wise; Mercury
Buddhi|बुद्धि|g|intelligence, understanding
Bulbul|बुलबुल|g|nightingale, songbird|ur
Baidyanāth|बैद्यनाथ|b|lord of physicians; Śiva|hi
Baijnāth|बैजनाथ|b|lord of physicians; Śiva|hi
Belā|बेला|g|jasmine; a moment of time
Baisākhī|बैसाखी|g|the spring harvest festival|pa
Bodh|बोध|b|awakening, understanding
Baudhāyan|बौधायन|b|the ancient sage and mathematician
Bodhi|बोधि|e|awakening`;

const strip = (s: string) => s.replace(/ṛ/g, "ri").replace(/Ṛ/g, "Ri").normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");

/** "Āditya" → "Aditya": the spelling without marks, as it files. */
export const plainOf = strip;

const VOWEL = /^(ai|au|a|i|u|e|o)/;
const CLASS: Record<string, string> = { ai: "e", au: "o", a: "a", i: "i", u: "u", e: "e", o: "o" };

/** The opening sound of a name, the way NAME_SOUNDS writes it: "Kailāsh" → "Ke", "Īshā" → "I". Empty when it has none. */
export function soundOf(name: string): string {
  const p = strip(name).toLowerCase();
  const head = /^[^aeiou]*/.exec(p)?.[0] ?? "";
  const v = VOWEL.exec(p.slice(head.length))?.[1];
  if (!v) return "";
  const cls = CLASS[v] ?? "";
  if (!head) return cls.toUpperCase();
  return `${head.charAt(0).toUpperCase()}${head.slice(1)}${cls}`;
}

const FIRST = /^(chh|ch|sh|kh|gh|jh|th|dh|ph|bh|[^aeiou])/;

/**
 * How a name opens. `joined` is the opening as written when it is a joined sound ("Shr" for Shruti,
 * "Kr" for Kṛshṇa, since ऋ is said "ri"), else empty. `sound` is the first consonant with the first
 * vowel: for a plain opening that is the sound of the old table; for a joined one it is the modern
 * habit of naming sites and many astrologers, which the table itself knows nothing of.
 */
export function openingOf(name: string): { sound: string; joined: string } {
  const p = strip(name).toLowerCase();
  const head = /^[^aeiou]*/.exec(p)?.[0] ?? "";
  const v = VOWEL.exec(p.slice(head.length))?.[1];
  const first = FIRST.exec(head)?.[1] ?? "";
  if (!v || head.length <= first.length) return { sound: soundOf(name), joined: "" };
  return {
    sound: `${first.charAt(0).toUpperCase()}${first.slice(1)}${CLASS[v] ?? ""}`,
    joined: `${head.charAt(0).toUpperCase()}${head.slice(1)}`,
  };
}

const GENDER: Record<string, NameGender> = { g: "girl", b: "boy", e: "either" };

function parse(sound: string | null, block: string): BabyName[] {
  const out: BabyName[] = [];
  for (const line of block.split("\n")) {
    if (!line.trim()) continue;
    const [name = "", deva = "", g = "", meaning = "", origin = "", plain = ""] = line.split("|").map((x) => x.trim());
    const n: BabyName = {
      name,
      plain: plain || strip(name),
      deva,
      gender: GENDER[g] ?? "either",
      meaning,
      origin: (origin || "sa") as NameOrigin,
      sound: sound ?? "",
    };
    if (sound === null) {
      const o = openingOf(name);
      n.sound = o.sound;
      n.joined = o.joined;
    }
    out.push(n);
  }
  return out;
}

/** Every name, by opening sound; within a sound in the order written (boys, either, girls, then regional). */
export const NAMES_BY_SOUND: Readonly<Record<string, readonly BabyName[]>> = Object.fromEntries(
  Object.entries(RAW).map(([sound, block]) => [sound, parse(sound, block)]),
);

export const ALL_NAMES: readonly BabyName[] = Object.values(NAMES_BY_SOUND).flat();

/**
 * Names that open with a joined sound, in the order written. Each carries `joined` and the sound a
 * modern habit files it under; they are never part of ALL_NAMES or NAMES_BY_SOUND.
 */
export const JOINED_NAMES: readonly BabyName[] = parse(null, JOINED);

/**
 * Names that begin with B, each filed under the Va-sound many almanacs read as its own, with
 * `readAs` saying how it really begins. Never part of ALL_NAMES or NAMES_BY_SOUND.
 */
export const B_NAMES: readonly BabyName[] = parse("", B_RAW).map((n) => {
  const readAs = soundOf(n.name);
  return { ...n, sound: `V${readAs.slice(1)}`, readAs };
});

/** The B names for a sound of the table that is also read with B ("Va" → the Ba names). */
export function alsoReadFor(sound: string): BabyName[] {
  return B_NAMES.filter((n) => n.sound === sound);
}

/** The joined-sound names a modern habit files with one sound of the table. */
export function joinedFor(sound: string): BabyName[] {
  return JOINED_NAMES.filter((n) => n.sound === sound);
}

/** Below this many names a sound is called thin, and the screen says so. */
export const FEW = 6;

/** The unaspirated partner of an aspirated opening, and the nearest for the nasal that begins no word. */
const SOFTER: Record<string, readonly string[]> = {
  Kh: ["K"],
  Gh: ["G"],
  Chh: ["Ch"],
  Jh: ["J"],
  Th: ["T"],
  Dh: ["D"],
  Ph: ["P"],
  Ng: ["N", "G"],
};
const VOWELS = ["a", "i", "u", "e", "o"];

const count = (sound: string) => NAMES_BY_SOUND[sound]?.length ?? 0;

/**
 * For a sound with few names or none: the nearest sounds that do have names. First the same sound
 * said without its breath (Gha → Ga), then the same consonant with another vowel (Vu → Va, Vi).
 * A widely followed custom, not a rule of the old table.
 */
export function nearestSounds(sound: string, max = 3): string[] {
  const m = /^(.*?)([aeiou])$/.exec(sound);
  if (!m) return [];
  const head = m[1] ?? "";
  const v = m[2] ?? "a";
  const out: string[] = [];
  const add = (s: string) => {
    if (s !== sound && count(s) >= FEW && !out.includes(s)) out.push(s);
  };
  for (const h of SOFTER[head] ?? []) add(`${h}${v}`);
  if (head && !out.length) for (const o of VOWELS) add(`${head}${o}`);
  if (!out.length) for (const h of SOFTER[head] ?? []) for (const o of VOWELS) add(`${h}${o}`);
  return out.slice(0, max);
}

export interface SoundNames {
  sound: string;
  names: readonly BabyName[];
  /** "none": no name in everyday use begins with it. "few": fewer than six do. Undefined when there are plenty. */
  thin?: "none" | "few";
  /** For a thin sound, the nearest sounds families take instead, by custom. */
  nearest: string[];
}

/** The names for one opening sound, with an honest note when there are few or none. */
export function namesFor(sound: string): SoundNames {
  const names = NAMES_BY_SOUND[sound] ?? [];
  if (names.length >= FEW) return { sound, names, nearest: [] };
  return { sound, names, thin: names.length === 0 ? "none" : "few", nearest: nearestSounds(sound) };
}

/** Lower-case, unmarked, with doubled letters and a few spelling habits evened out, for search. */
export function foldName(s: string): string {
  return strip(s)
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/th/g, "t")
    .replace(/(.)\1+/g, "$1");
}

/** Names whose spelling, Devanagari or meaning contains the query. */
export function searchNames(list: readonly BabyName[], query: string): BabyName[] {
  const raw = query.trim();
  if (!raw) return [...list];
  const q = foldName(raw);
  const words = raw.toLowerCase();
  return list.filter(
    (n) =>
      (q && (foldName(n.name).includes(q) || foldName(n.plain).includes(q))) ||
      n.deva.includes(raw) ||
      n.meaning.toLowerCase().includes(words),
  );
}
