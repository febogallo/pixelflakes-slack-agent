// Realistic, schema-valid canned model outputs for MOCK mode (pre-postprocess shape).
import type {
  CarePlanOutput,
  DailyNoteOutput,
  DiagnoseOutput,
  IdentifyOutput,
  SearchOutput,
  ToxicityOutput,
  WaterCheckOutput,
  WeedOutput,
} from "../schemas/outputs.js";
import type { Locale } from "../schemas/types.js";

type L<T> = Record<Locale, T>;

const monsteraCare: L<NonNullable<IdentifyOutput["careProfile"]>> = {
  en: {
    light: "bright_indirect",
    lightLuxMin: 5000,
    lightLuxMax: 20000,
    waterIntervalDays: 7,
    waterNotes: "Water when the top 3-5 cm of soil is dry. Let excess drain away and never leave it standing in water.",
    fertilizeIntervalDays: 30,
    mistIntervalDays: null,
    pruneIntervalDays: 90,
    rotateIntervalDays: 14,
    repotIntervalMonths: 24,
    winterWaterMultiplier: 1.5,
    fertilizeInWinter: false,
    humidity: "medium",
    tempMinC: 15,
    tempMaxC: 30,
    soil: "Chunky, well-draining aroid mix (potting soil, orchid bark and perlite).",
    difficulty: "easy",
    growthRate: "fast",
    tips: [
      "Give it a moss pole or stake to climb for bigger, more split leaves.",
      "Wipe the leaves every few weeks so they can photosynthesise well.",
      "Brown crispy edges usually mean low humidity or irregular watering.",
    ],
  },
  es: {
    light: "bright_indirect",
    lightLuxMin: 5000,
    lightLuxMax: 20000,
    waterIntervalDays: 7,
    waterNotes: "Riega cuando los 3-5 cm superiores del sustrato estén secos. Deja drenar el exceso y no la dejes con agua estancada.",
    fertilizeIntervalDays: 30,
    mistIntervalDays: null,
    pruneIntervalDays: 90,
    rotateIntervalDays: 14,
    repotIntervalMonths: 24,
    winterWaterMultiplier: 1.5,
    fertilizeInWinter: false,
    humidity: "medium",
    tempMinC: 15,
    tempMaxC: 30,
    soil: "Mezcla aireada y con buen drenaje para aráceas (sustrato universal, corteza de orquídea y perlita).",
    difficulty: "easy",
    growthRate: "fast",
    tips: [
      "Dale un tutor de musgo para que trepe: las hojas serán más grandes y con más cortes.",
      "Limpia las hojas con un paño húmedo cada pocas semanas para que respire mejor.",
      "Los bordes marrones y crujientes suelen indicar poca humedad o riego irregular.",
    ],
  },
};

const monsteraTox: L<NonNullable<IdentifyOutput["toxicity"]>> = {
  en: { cats: "moderate", dogs: "moderate", children: "mild", note: "Contains insoluble calcium oxalates: chewing causes mouth irritation, drooling and vomiting. Keep out of reach of pets and small children." },
  es: { cats: "moderate", dogs: "moderate", children: "mild", note: "Contiene oxalatos de calcio insolubles: al masticarla provoca irritación de boca, babeo y vómitos. Mantenla fuera del alcance de mascotas y niños pequeños." },
};

export const IDENTIFY_FIXTURE: L<IdentifyOutput> = {
  en: {
    isPlant: true,
    imageQuality: "good",
    top: {
      scientificName: "Monstera deliciosa",
      commonNames: ["Swiss cheese plant", "Monstera", "Split-leaf philodendron"],
      family: "Araceae",
      confidence: 0.93,
      reasoning: "Large heart-shaped leaves with deep splits and oval holes along the midrib, on a thick stem with aerial roots.",
    },
    alternatives: [
      { scientificName: "Rhaphidophora tetrasperma", commonName: "Mini monstera", confidence: 0.04, distinguishingFeature: "Much smaller leaves with splits that reach the leaf edge, and a slimmer stem." },
      { scientificName: "Epipremnum pinnatum", commonName: "Dragon-tail plant", confidence: 0.02, distinguishingFeature: "Leaves are more elongated and the cuts are deeper and more regular." },
    ],
    careProfile: monsteraCare.en,
    toxicity: monsteraTox.en,
    funFact: "In the wild, Monstera deliciosa grows holes in its leaves so wind and heavy rain can pass through without tearing them.",
    needsAnotherPhoto: false,
    photoTip: null,
  },
  es: {
    isPlant: true,
    imageQuality: "good",
    top: {
      scientificName: "Monstera deliciosa",
      commonNames: ["Costilla de Adán", "Monstera", "Ceriman"],
      family: "Araceae",
      confidence: 0.93,
      reasoning: "Hojas grandes en forma de corazón con cortes profundos y agujeros ovalados junto al nervio central, sobre un tallo grueso con raíces aéreas.",
    },
    alternatives: [
      { scientificName: "Rhaphidophora tetrasperma", commonName: "Monstera mini", confidence: 0.04, distinguishingFeature: "Hojas mucho más pequeñas con cortes que llegan al borde y un tallo más delgado." },
      { scientificName: "Epipremnum pinnatum", commonName: "Planta cola de dragón", confidence: 0.02, distinguishingFeature: "Las hojas son más alargadas y los cortes son más profundos y regulares." },
    ],
    careProfile: monsteraCare.es,
    toxicity: monsteraTox.es,
    funFact: "En la selva, la Monstera deliciosa desarrolla agujeros en las hojas para que el viento y la lluvia fuerte pasen sin romperlas.",
    needsAnotherPhoto: false,
    photoTip: null,
  },
};

export const DIAGNOSE_FIXTURE: L<DiagnoseOutput> = {
  en: {
    isPlant: true,
    plantGuess: { scientificName: "Monstera deliciosa", commonName: "Swiss cheese plant" },
    overallHealth: "sick",
    issues: [
      {
        name: "Early root rot from overwatering",
        category: "watering",
        confidence: 0.82,
        severity: "medium",
        evidence: "Lower leaves are yellowing and drooping while the soil surface looks wet and dark. Stem base is slightly soft.",
        causes: ["Watering before the soil has dried", "Pot without drainage or a saucer that stays full", "Dense, compacted soil"],
      },
      {
        name: "Nutrient deficiency (nitrogen)",
        category: "nutrient",
        confidence: 0.18,
        severity: "low",
        evidence: "Uniform pale yellow on older leaves can also point to low nitrogen, but the soggy soil makes this less likely.",
        causes: ["No fertiliser for many months"],
      },
    ],
    primaryIssueIndex: 0,
    treatmentPlan: {
      summary: "Let the soil dry out, check the roots and refresh the soil if they are mushy, then water more carefully.",
      steps: [
        { order: 1, title: "Stop watering and let the soil dry", instructions: "Do not water until the top 5 cm of soil is dry. Empty the saucer and move the plant to a bright spot with some airflow.", dayOffset: 0, repeatEveryDays: null, occurrences: 1, careType: "treatment" },
        { order: 2, title: "Remove damaged leaves", instructions: "Cut off fully yellow or mushy leaves with clean scissors. Leave leaves that are only slightly pale.", dayOffset: 0, repeatEveryDays: null, occurrences: 1, careType: "prune" },
        { order: 3, title: "Check the roots and repot if needed", instructions: "Slide the plant out of its pot. Trim brown, mushy roots, then repot into fresh chunky aroid mix in a pot with drainage holes.", dayOffset: 2, repeatEveryDays: null, occurrences: 1, careType: "repot" },
        { order: 4, title: "Water carefully again", instructions: "Once the top 5 cm of soil is dry, water thoroughly and let all the excess drain away. Then check the soil every 3 days before watering.", dayOffset: 10, repeatEveryDays: 7, occurrences: 4, careType: "water" },
      ],
      prevention: ["Always check that the top 5 cm of soil is dry before watering.", "Use a pot with drainage holes and empty the saucer after 15 minutes.", "Water less often in winter."],
      recoveryWeeks: 6,
      whenToSeekExpert: "If new leaves also turn yellow after 2 weeks, the stem turns black or soft, or there is a rotten smell from the soil.",
    },
    needsAnotherPhoto: false,
    photoTip: null,
  },
  es: {
    isPlant: true,
    plantGuess: { scientificName: "Monstera deliciosa", commonName: "Costilla de Adán" },
    overallHealth: "sick",
    issues: [
      {
        name: "Podredumbre temprana de la raíz por exceso de riego",
        category: "watering",
        confidence: 0.82,
        severity: "medium",
        evidence: "Las hojas inferiores están amarillas y caídas mientras la superficie del sustrato se ve húmeda y oscura. La base del tallo está algo blanda.",
        causes: ["Regar antes de que el sustrato se seque", "Maceta sin drenaje o plato que se queda siempre lleno", "Sustrato denso y compactado"],
      },
      {
        name: "Carencia de nutrientes (nitrógeno)",
        category: "nutrient",
        confidence: 0.18,
        severity: "low",
        evidence: "Un amarillo pálido uniforme en las hojas viejas también puede indicar falta de nitrógeno, pero el sustrato encharcado lo hace menos probable.",
        causes: ["Meses sin abonar"],
      },
    ],
    primaryIssueIndex: 0,
    treatmentPlan: {
      summary: "Deja secar el sustrato, revisa las raíces y renueva la tierra si están blandas; después riega con más cuidado.",
      steps: [
        { order: 1, title: "Deja de regar y deja secar el sustrato", instructions: "No riegues hasta que los 5 cm superiores estén secos. Vacía el plato y coloca la planta en un sitio luminoso con algo de corriente de aire.", dayOffset: 0, repeatEveryDays: null, occurrences: 1, careType: "treatment" },
        { order: 2, title: "Retira las hojas dañadas", instructions: "Corta con unas tijeras limpias las hojas totalmente amarillas o blandas. Deja las que solo están algo pálidas.", dayOffset: 0, repeatEveryDays: null, occurrences: 1, careType: "prune" },
        { order: 3, title: "Revisa las raíces y trasplanta si hace falta", instructions: "Saca la planta de la maceta. Recorta las raíces marrones y blandas y trasplanta a mezcla fresca para aráceas en una maceta con agujeros de drenaje.", dayOffset: 2, repeatEveryDays: null, occurrences: 1, careType: "repot" },
        { order: 4, title: "Vuelve a regar con cuidado", instructions: "Cuando los 5 cm superiores estén secos, riega a fondo y deja escurrir todo el exceso. Después comprueba el sustrato cada 3 días antes de regar.", dayOffset: 10, repeatEveryDays: 7, occurrences: 4, careType: "water" },
      ],
      prevention: ["Comprueba siempre que los 5 cm superiores estén secos antes de regar.", "Usa una maceta con agujeros de drenaje y vacía el plato a los 15 minutos.", "Riega menos en invierno."],
      recoveryWeeks: 6,
      whenToSeekExpert: "Si las hojas nuevas también se ponen amarillas tras 2 semanas, el tallo se vuelve negro o blando, o el sustrato huele a podrido.",
    },
    needsAnotherPhoto: false,
    photoTip: null,
  },
};

export const WEED_FIXTURE: L<WeedOutput> = {
  en: {
    isPlant: true,
    classification: "wildflower",
    scientificName: "Taraxacum officinale",
    commonName: "Dandelion",
    confidence: 0.91,
    invasiveness: "low",
    pollinatorValue: "high",
    recommendation: "keep",
    removalMethod: "If you do want it out of a lawn, pull it up with the whole taproot using a weeder, ideally after rain. Mulching stops new seedlings.",
    usefulness: "Leaves and flowers are traditionally eaten, but only if 100% identified and picked away from roads and treated lawns.",
    toxicityWarning: null,
    regionNote: "Common across Europe and North America and an early food source for bees in spring.",
    reasoning: "Rosette of deeply toothed leaves and a single yellow flower head on a hollow stalk with milky sap.",
  },
  es: {
    isPlant: true,
    classification: "wildflower",
    scientificName: "Taraxacum officinale",
    commonName: "Diente de león",
    confidence: 0.91,
    invasiveness: "low",
    pollinatorValue: "high",
    recommendation: "keep",
    removalMethod: "Si quieres quitarlo del césped, arráncalo entero con la raíz pivotante usando un desbrozador manual, mejor tras la lluvia. El acolchado evita nuevas plántulas.",
    usefulness: "Las hojas y las flores se comen tradicionalmente, pero solo si estás 100% seguro de la identificación y lejos de carreteras y céspedes tratados.",
    toxicityWarning: null,
    regionNote: "Muy común en Europa y América del Norte, y una de las primeras fuentes de alimento para las abejas en primavera.",
    reasoning: "Roseta de hojas profundamente dentadas y una sola cabezuela amarilla sobre un tallo hueco con látex blanco.",
  },
};

export const WATER_CHECK_FIXTURE: L<WaterCheckOutput> = {
  en: {
    visibleSubject: "both",
    needsWater: "soon",
    confidence: 0.78,
    soilMoisture: "slightly_moist",
    signs: ["Soil surface is lighter and starting to dry", "Small gap beginning at the pot edge", "Leaves are still firm and upright"],
    recommendation: "Not urgent yet. Check again tomorrow and water when the top 3-5 cm of soil feel dry.",
    waterAmountHint: "Water slowly until it runs out of the drainage holes, then empty the saucer.",
    checkAgainInDays: 2,
    overwateringWarning: null,
  },
  es: {
    visibleSubject: "both",
    needsWater: "soon",
    confidence: 0.78,
    soilMoisture: "slightly_moist",
    signs: ["La superficie del sustrato está más clara y empieza a secarse", "Empieza a verse un pequeño hueco junto al borde de la maceta", "Las hojas siguen firmes y erguidas"],
    recommendation: "Todavía no es urgente. Vuelve a mirar mañana y riega cuando los 3-5 cm superiores estén secos al tacto.",
    waterAmountHint: "Riega despacio hasta que salga agua por los agujeros de drenaje y vacía el plato.",
    checkAgainInDays: 2,
    overwateringWarning: null,
  },
};

export const TOXICITY_FIXTURE: L<ToxicityOutput> = {
  en: {
    identifiedPlant: { scientificName: "Monstera deliciosa", commonName: "Swiss cheese plant", confidence: 0.92 },
    isPlant: true,
    overallRisk: "moderate",
    groups: [
      { group: "cats", risk: "moderate", toxicParts: ["leaves", "stems"], toxicCompounds: ["insoluble calcium oxalates"], symptoms: ["Drooling", "Pawing at the mouth", "Vomiting", "Mouth and tongue irritation"] },
      { group: "dogs", risk: "moderate", toxicParts: ["leaves", "stems"], toxicCompounds: ["insoluble calcium oxalates"], symptoms: ["Drooling", "Vomiting", "Difficulty swallowing", "Mouth irritation"] },
      { group: "children", risk: "mild", toxicParts: ["leaves", "stems"], toxicCompounds: ["insoluble calcium oxalates"], symptoms: ["Burning mouth and lips", "Swelling of the mouth", "Stomach upset"] },
    ],
    ifIngested: "Cats, dogs and small children are at risk if they chew the leaves or stems. If a pet has eaten any, contact a veterinarian or an animal poison control line immediately. For a person, contact a doctor or poison control, and call emergency services if there is trouble breathing, swelling of the throat, seizures or unconsciousness. Do not induce vomiting unless a professional tells you to.",
    skinContact: "Sap can irritate skin and eyes. Wash with plenty of water.",
    safeAlternatives: ["Calathea", "Boston fern", "Parlor palm", "Spider plant"],
  },
  es: {
    identifiedPlant: { scientificName: "Monstera deliciosa", commonName: "Costilla de Adán", confidence: 0.92 },
    isPlant: true,
    overallRisk: "moderate",
    groups: [
      { group: "cats", risk: "moderate", toxicParts: ["hojas", "tallos"], toxicCompounds: ["oxalatos de calcio insolubles"], symptoms: ["Babeo", "Se rasca la boca con la pata", "Vómitos", "Irritación de boca y lengua"] },
      { group: "dogs", risk: "moderate", toxicParts: ["hojas", "tallos"], toxicCompounds: ["oxalatos de calcio insolubles"], symptoms: ["Babeo", "Vómitos", "Dificultad para tragar", "Irritación de la boca"] },
      { group: "children", risk: "mild", toxicParts: ["hojas", "tallos"], toxicCompounds: ["oxalatos de calcio insolubles"], symptoms: ["Quemazón en boca y labios", "Hinchazón de la boca", "Malestar de estómago"] },
    ],
    ifIngested: "Gatos, perros y niños pequeños están en riesgo si mastican hojas o tallos. Si una mascota ha comido alguna parte, contacta de inmediato con un veterinario o un servicio de toxicología veterinaria. Si es una persona, contacta con un médico o con toxicología y llama a emergencias si hay dificultad para respirar, hinchazón de garganta, convulsiones o pérdida de conciencia. No provoques el vómito salvo que un profesional te lo indique.",
    skinContact: "La savia puede irritar la piel y los ojos. Lava con abundante agua.",
    safeAlternatives: ["Calathea", "Helecho de Boston", "Palmera areca", "Cinta (Chlorophytum)"],
  },
};

export function carePlanFixture(locale: Locale, speciesName: string): CarePlanOutput {
  return {
    matched: true,
    scientificName: null,
    commonName: speciesName,
    careProfile: monsteraCare[locale],
    toxicity: monsteraTox[locale],
    summary:
      locale === "es"
        ? `${speciesName} se siente a gusto con luz brillante indirecta y riegos regulares sin encharcar. Deja secar la capa superior del sustrato entre riegos y abónala una vez al mes en primavera y verano.`
        : `${speciesName} is happiest in bright, indirect light with steady watering that never leaves it soggy. Let the top layer of soil dry between waterings and feed it monthly in spring and summer.`,
  };
}

export const SEARCH_FIXTURE: L<SearchOutput> = {
  en: {
    items: [
      { kind: "species", title: "Monstera", subtitle: "Monstera deliciosa", scientificName: "Monstera deliciosa", summary: "A classic climbing houseplant with big split leaves. Easy to grow in bright, indirect light.", tags: ["easy", "bright indirect", "toxic to pets"] },
      { kind: "disease", title: "Root rot", subtitle: "Caused by overwatering", scientificName: null, summary: "Roots turn brown and mushy and leaves yellow and droop. Let the soil dry, trim rotten roots and repot into fresh, well-draining soil.", tags: ["watering", "common"] },
      { kind: "care_tip", title: "How to know when to water", subtitle: "Soil check", scientificName: null, summary: "Push a finger 3-5 cm into the soil. If it feels dry, water thoroughly. If it is damp, wait a couple more days.", tags: ["watering", "beginner"] },
    ],
  },
  es: {
    items: [
      { kind: "species", title: "Monstera", subtitle: "Monstera deliciosa", scientificName: "Monstera deliciosa", summary: "Una planta de interior trepadora clásica con hojas grandes y recortadas. Fácil de cultivar con luz brillante indirecta.", tags: ["fácil", "luz indirecta", "tóxica para mascotas"] },
      { kind: "disease", title: "Podredumbre de la raíz", subtitle: "Causada por exceso de riego", scientificName: null, summary: "Las raíces se ponen marrones y blandas y las hojas amarillean y caen. Deja secar el sustrato, recorta las raíces podridas y trasplanta a tierra fresca con buen drenaje.", tags: ["riego", "frecuente"] },
      { kind: "care_tip", title: "Cómo saber cuándo regar", subtitle: "Prueba del dedo", scientificName: null, summary: "Introduce un dedo 3-5 cm en el sustrato. Si está seco, riega a fondo. Si está húmedo, espera un par de días más.", tags: ["riego", "principiantes"] },
    ],
  },
};

export const DAILY_NOTE_FIXTURE: L<DailyNoteOutput> = {
  en: {
    note: "Good morning! A couple of plants would love a drink today, and the rest are doing great. I'm proud of you.",
    mood: "happy",
    tip: "Rotate your plants a quarter turn so every side gets some sun.",
  },
  es: {
    note: "¡Buenos días! Un par de plantas agradecerán un poco de agua hoy y el resto va genial. ¡Estoy orgulloso de ti!",
    mood: "happy",
    tip: "Gira tus plantas un cuarto de vuelta para que todos los lados reciban sol.",
  },
};
