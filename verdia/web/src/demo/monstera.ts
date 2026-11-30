// Static, bundled demo data for /demo (SPEC 2.3): a sick Monstera. No API calls, no quota.
// The text mirrors the server mock fixtures so the demo shows exactly what a real scan returns.
import type { DiagnoseResult, IdentifyResult } from "../api/types";
import type { Locale } from "../domain/types";

export const DEMO_PHOTO_URL = "/demo/monstera-sick.svg";

export const DEMO_IDENTIFY: Record<Locale, IdentifyResult> = {
  "en": {
    "status": "confident",
    "isPlant": true,
    "imageQuality": "good",
    "top": {
      "scientificName": "Monstera deliciosa",
      "commonNames": [
        "Swiss cheese plant",
        "Monstera",
        "Split-leaf philodendron"
      ],
      "family": "Araceae",
      "confidence": 0.93,
      "reasoning": "Large heart-shaped leaves with deep splits and oval holes along the midrib, on a thick stem with aerial roots."
    },
    "alternatives": [
      {
        "scientificName": "Rhaphidophora tetrasperma",
        "commonName": "Mini monstera",
        "confidence": 0.04,
        "distinguishingFeature": "Much smaller leaves with splits that reach the leaf edge, and a slimmer stem."
      },
      {
        "scientificName": "Epipremnum pinnatum",
        "commonName": "Dragon-tail plant",
        "confidence": 0.02,
        "distinguishingFeature": "Leaves are more elongated and the cuts are deeper and more regular."
      }
    ],
    "careProfile": {
      "light": "bright_indirect",
      "lightLuxMin": 5000,
      "lightLuxMax": 20000,
      "waterIntervalDays": 7,
      "waterNotes": "Water when the top 3-5 cm of soil is dry. Let excess drain away and never leave it standing in water.",
      "fertilizeIntervalDays": 30,
      "mistIntervalDays": null,
      "pruneIntervalDays": 90,
      "rotateIntervalDays": 14,
      "repotIntervalMonths": 24,
      "winterWaterMultiplier": 1.5,
      "fertilizeInWinter": false,
      "humidity": "medium",
      "tempMinC": 15,
      "tempMaxC": 30,
      "soil": "Chunky, well-draining aroid mix (potting soil, orchid bark and perlite).",
      "difficulty": "easy",
      "growthRate": "fast",
      "tips": [
        "Give it a moss pole or stake to climb for bigger, more split leaves.",
        "Wipe the leaves every few weeks so they can photosynthesise well.",
        "Brown crispy edges usually mean low humidity or irregular watering."
      ]
    },
    "toxicity": {
      "cats": "moderate",
      "dogs": "moderate",
      "children": "mild",
      "note": "Contains insoluble calcium oxalates: chewing causes mouth irritation, drooling and vomiting. Keep out of reach of pets and small children."
    },
    "funFact": "In the wild, Monstera deliciosa grows holes in its leaves so wind and heavy rain can pass through without tearing them.",
    "needsAnotherPhoto": false,
    "photoTip": null
  },
  "es": {
    "status": "confident",
    "isPlant": true,
    "imageQuality": "good",
    "top": {
      "scientificName": "Monstera deliciosa",
      "commonNames": [
        "Costilla de Adán",
        "Monstera",
        "Ceriman"
      ],
      "family": "Araceae",
      "confidence": 0.93,
      "reasoning": "Hojas grandes en forma de corazón con cortes profundos y agujeros ovalados junto al nervio central, sobre un tallo grueso con raíces aéreas."
    },
    "alternatives": [
      {
        "scientificName": "Rhaphidophora tetrasperma",
        "commonName": "Monstera mini",
        "confidence": 0.04,
        "distinguishingFeature": "Hojas mucho más pequeñas con cortes que llegan al borde y un tallo más delgado."
      },
      {
        "scientificName": "Epipremnum pinnatum",
        "commonName": "Planta cola de dragón",
        "confidence": 0.02,
        "distinguishingFeature": "Las hojas son más alargadas y los cortes son más profundos y regulares."
      }
    ],
    "careProfile": {
      "light": "bright_indirect",
      "lightLuxMin": 5000,
      "lightLuxMax": 20000,
      "waterIntervalDays": 7,
      "waterNotes": "Riega cuando los 3-5 cm superiores del sustrato estén secos. Deja drenar el exceso y no la dejes con agua estancada.",
      "fertilizeIntervalDays": 30,
      "mistIntervalDays": null,
      "pruneIntervalDays": 90,
      "rotateIntervalDays": 14,
      "repotIntervalMonths": 24,
      "winterWaterMultiplier": 1.5,
      "fertilizeInWinter": false,
      "humidity": "medium",
      "tempMinC": 15,
      "tempMaxC": 30,
      "soil": "Mezcla aireada y con buen drenaje para aráceas (sustrato universal, corteza de orquídea y perlita).",
      "difficulty": "easy",
      "growthRate": "fast",
      "tips": [
        "Dale un tutor de musgo para que trepe: las hojas serán más grandes y con más cortes.",
        "Limpia las hojas con un paño húmedo cada pocas semanas para que respire mejor.",
        "Los bordes marrones y crujientes suelen indicar poca humedad o riego irregular."
      ]
    },
    "toxicity": {
      "cats": "moderate",
      "dogs": "moderate",
      "children": "mild",
      "note": "Contiene oxalatos de calcio insolubles: al masticarla provoca irritación de boca, babeo y vómitos. Mantenla fuera del alcance de mascotas y niños pequeños."
    },
    "funFact": "En la selva, la Monstera deliciosa desarrolla agujeros en las hojas para que el viento y la lluvia fuerte pasen sin romperlas.",
    "needsAnotherPhoto": false,
    "photoTip": null
  }
};

export const DEMO_DIAGNOSE: Record<Locale, DiagnoseResult> = {
  "en": {
    "status": "confident",
    "isPlant": true,
    "plantGuess": {
      "scientificName": "Monstera deliciosa",
      "commonName": "Swiss cheese plant"
    },
    "overallHealth": "sick",
    "issues": [
      {
        "name": "Early root rot from overwatering",
        "category": "watering",
        "confidence": 0.82,
        "severity": "medium",
        "evidence": "Lower leaves are yellowing and drooping while the soil surface looks wet and dark. Stem base is slightly soft.",
        "causes": [
          "Watering before the soil has dried",
          "Pot without drainage or a saucer that stays full",
          "Dense, compacted soil"
        ]
      },
      {
        "name": "Nutrient deficiency (nitrogen)",
        "category": "nutrient",
        "confidence": 0.18,
        "severity": "low",
        "evidence": "Uniform pale yellow on older leaves can also point to low nitrogen, but the soggy soil makes this less likely.",
        "causes": [
          "No fertiliser for many months"
        ]
      }
    ],
    "primaryIssueIndex": 0,
    "treatmentPlan": {
      "summary": "Let the soil dry out, check the roots and refresh the soil if they are mushy, then water more carefully.",
      "steps": [
        {
          "order": 1,
          "title": "Stop watering and let the soil dry",
          "instructions": "Do not water until the top 5 cm of soil is dry. Empty the saucer and move the plant to a bright spot with some airflow.",
          "dayOffset": 0,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "treatment"
        },
        {
          "order": 2,
          "title": "Remove damaged leaves",
          "instructions": "Cut off fully yellow or mushy leaves with clean scissors. Leave leaves that are only slightly pale.",
          "dayOffset": 0,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "prune"
        },
        {
          "order": 3,
          "title": "Check the roots and repot if needed",
          "instructions": "Slide the plant out of its pot. Trim brown, mushy roots, then repot into fresh chunky aroid mix in a pot with drainage holes.",
          "dayOffset": 2,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "repot"
        },
        {
          "order": 4,
          "title": "Water carefully again",
          "instructions": "Once the top 5 cm of soil is dry, water thoroughly and let all the excess drain away. Then check the soil every 3 days before watering.",
          "dayOffset": 10,
          "repeatEveryDays": 7,
          "occurrences": 4,
          "careType": "water"
        }
      ],
      "prevention": [
        "Always check that the top 5 cm of soil is dry before watering.",
        "Use a pot with drainage holes and empty the saucer after 15 minutes.",
        "Water less often in winter."
      ],
      "recoveryWeeks": 6,
      "whenToSeekExpert": "If new leaves also turn yellow after 2 weeks, the stem turns black or soft, or there is a rotten smell from the soil."
    },
    "needsAnotherPhoto": false,
    "photoTip": null
  },
  "es": {
    "status": "confident",
    "isPlant": true,
    "plantGuess": {
      "scientificName": "Monstera deliciosa",
      "commonName": "Costilla de Adán"
    },
    "overallHealth": "sick",
    "issues": [
      {
        "name": "Podredumbre temprana de la raíz por exceso de riego",
        "category": "watering",
        "confidence": 0.82,
        "severity": "medium",
        "evidence": "Las hojas inferiores están amarillas y caídas mientras la superficie del sustrato se ve húmeda y oscura. La base del tallo está algo blanda.",
        "causes": [
          "Regar antes de que el sustrato se seque",
          "Maceta sin drenaje o plato que se queda siempre lleno",
          "Sustrato denso y compactado"
        ]
      },
      {
        "name": "Carencia de nutrientes (nitrógeno)",
        "category": "nutrient",
        "confidence": 0.18,
        "severity": "low",
        "evidence": "Un amarillo pálido uniforme en las hojas viejas también puede indicar falta de nitrógeno, pero el sustrato encharcado lo hace menos probable.",
        "causes": [
          "Meses sin abonar"
        ]
      }
    ],
    "primaryIssueIndex": 0,
    "treatmentPlan": {
      "summary": "Deja secar el sustrato, revisa las raíces y renueva la tierra si están blandas; después riega con más cuidado.",
      "steps": [
        {
          "order": 1,
          "title": "Deja de regar y deja secar el sustrato",
          "instructions": "No riegues hasta que los 5 cm superiores estén secos. Vacía el plato y coloca la planta en un sitio luminoso con algo de corriente de aire.",
          "dayOffset": 0,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "treatment"
        },
        {
          "order": 2,
          "title": "Retira las hojas dañadas",
          "instructions": "Corta con unas tijeras limpias las hojas totalmente amarillas o blandas. Deja las que solo están algo pálidas.",
          "dayOffset": 0,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "prune"
        },
        {
          "order": 3,
          "title": "Revisa las raíces y trasplanta si hace falta",
          "instructions": "Saca la planta de la maceta. Recorta las raíces marrones y blandas y trasplanta a mezcla fresca para aráceas en una maceta con agujeros de drenaje.",
          "dayOffset": 2,
          "repeatEveryDays": null,
          "occurrences": 1,
          "careType": "repot"
        },
        {
          "order": 4,
          "title": "Vuelve a regar con cuidado",
          "instructions": "Cuando los 5 cm superiores estén secos, riega a fondo y deja escurrir todo el exceso. Después comprueba el sustrato cada 3 días antes de regar.",
          "dayOffset": 10,
          "repeatEveryDays": 7,
          "occurrences": 4,
          "careType": "water"
        }
      ],
      "prevention": [
        "Comprueba siempre que los 5 cm superiores estén secos antes de regar.",
        "Usa una maceta con agujeros de drenaje y vacía el plato a los 15 minutos.",
        "Riega menos en invierno."
      ],
      "recoveryWeeks": 6,
      "whenToSeekExpert": "Si las hojas nuevas también se ponen amarillas tras 2 semanas, el tallo se vuelve negro o blando, o el sustrato huele a podrido."
    },
    "needsAnotherPhoto": false,
    "photoTip": null
  }
};
