// Response types: source of truth for web/src/api/types.ts (SPEC section 4).
export type Locale = "en" | "es";
export type LightBand = "low" | "medium" | "bright_indirect" | "direct";
export type ToxLevel = "non_toxic" | "mild" | "moderate" | "severe" | "unknown";
export type CareType = "water" | "fertilize" | "mist" | "prune" | "rotate" | "repot" | "treatment";
export type ResultStatus = "confident" | "likely" | "uncertain" | "not_plant";

export interface CareProfile {
  light: LightBand;
  lightLuxMin: number;
  lightLuxMax: number;
  waterIntervalDays: number;
  waterNotes: string;
  fertilizeIntervalDays: number | null;
  mistIntervalDays: number | null;
  pruneIntervalDays: number | null;
  rotateIntervalDays: number | null;
  repotIntervalMonths: number | null;
  winterWaterMultiplier: number;
  fertilizeInWinter: boolean;
  humidity: "low" | "medium" | "high";
  tempMinC: number;
  tempMaxC: number;
  soil: string;
  difficulty: "easy" | "moderate" | "hard";
  growthRate: "slow" | "medium" | "fast";
  tips: string[];
}

export interface ToxicitySummary {
  cats: ToxLevel;
  dogs: ToxLevel;
  children: ToxLevel;
  note: string;
}

export interface IdentifyResult {
  status: ResultStatus;
  isPlant: boolean;
  imageQuality: "good" | "blurry" | "too_dark" | "too_far" | "multiple_plants" | "partial";
  top: { scientificName: string; commonNames: string[]; family: string; confidence: number; reasoning: string } | null;
  alternatives: Array<{ scientificName: string; commonName: string; confidence: number; distinguishingFeature: string }>;
  careProfile: CareProfile | null;
  toxicity: ToxicitySummary | null;
  funFact: string | null;
  needsAnotherPhoto: boolean;
  photoTip: string | null;
}

export interface DiagnoseResult {
  status: "confident" | "likely" | "uncertain" | "healthy" | "not_plant";
  isPlant: boolean;
  plantGuess: { scientificName: string; commonName: string } | null;
  overallHealth: "healthy" | "minor_issues" | "sick" | "critical";
  issues: Array<{
    name: string;
    category: "fungal" | "bacterial" | "viral" | "pest" | "nutrient" | "watering" | "light" | "temperature" | "physical" | "other";
    confidence: number;
    severity: "low" | "medium" | "high";
    evidence: string;
    causes: string[];
  }>;
  primaryIssueIndex: number | null;
  treatmentPlan: {
    summary: string;
    steps: Array<{
      order: number;
      title: string;
      instructions: string;
      dayOffset: number;
      repeatEveryDays: number | null;
      occurrences: number;
      careType: "treatment" | "water" | "prune" | "repot" | "mist" | "fertilize" | "rotate";
    }>;
    prevention: string[];
    recoveryWeeks: number | null;
    whenToSeekExpert: string;
  } | null;
  needsAnotherPhoto: boolean;
  photoTip: string | null;
}

export interface WeedResult {
  status: ResultStatus;
  isPlant: boolean;
  classification: "weed" | "wildflower" | "cultivated" | "uncertain";
  scientificName: string | null;
  commonName: string | null;
  confidence: number;
  invasiveness: "none" | "low" | "medium" | "high" | "unknown";
  pollinatorValue: "none" | "low" | "medium" | "high" | "unknown";
  recommendation: "keep" | "remove" | "monitor";
  removalMethod: string | null;
  usefulness: string | null;
  toxicityWarning: string | null;
  regionNote: string | null;
  reasoning: string;
}

export interface WaterCheckResult {
  status: "confident" | "likely" | "uncertain";
  visibleSubject: "soil" | "plant" | "both" | "unclear";
  needsWater: "now" | "soon" | "not_yet" | "overwatered" | "unclear";
  confidence: number;
  soilMoisture: "dry" | "slightly_moist" | "moist" | "wet" | "unknown";
  signs: string[];
  recommendation: string;
  waterAmountHint: string | null;
  checkAgainInDays: number | null;
  overwateringWarning: string | null;
}

export interface ToxicityResult {
  status: ResultStatus;
  identifiedPlant: { scientificName: string; commonName: string; confidence: number } | null;
  isPlant: boolean;
  overallRisk: ToxLevel;
  groups: Array<{
    group: "cats" | "dogs" | "horses" | "birds" | "small_mammals" | "children" | "adults";
    risk: ToxLevel;
    toxicParts: string[];
    toxicCompounds: string[];
    symptoms: string[];
  }>;
  ifIngested: string;
  skinContact: string | null;
  safeAlternatives: string[];
  emergencyContacts: Array<{ label: string; phone: string; for: "pets" | "people" }>;
  disclaimer: string;
}

export interface CarePlanResult {
  matched: boolean;
  scientificName: string | null;
  commonName: string;
  careProfile: CareProfile | null;
  toxicity: ToxicitySummary | null;
  summary: string;
}

export interface SearchResult {
  query: string;
  items: Array<{
    kind: "species" | "care_tip" | "disease";
    title: string;
    subtitle: string;
    scientificName: string | null;
    summary: string;
    tags: string[];
  }>;
}

export interface DailyNoteResult {
  note: string;
  mood: "happy" | "thinking" | "worried" | "celebrating";
  tip: string | null;
}

export type WeatherKind = "sunny" | "cloudy" | "fog" | "rain" | "snow" | "storm" | "unknown";
export interface WeatherResult {
  timezone: string;
  current: { tempC: number; humidity: number; precipMm: number; kind: WeatherKind; isDay: boolean };
  daily: Array<{
    date: string;
    tMaxC: number;
    tMinC: number;
    precipMm: number;
    precipProb: number | null;
    humidityMean: number | null;
    uvMax: number | null;
    kind: WeatherKind;
  }>;
  fetchedAt: string;
}

export interface GeocodeResult {
  places: Array<{ label: string; lat: number; lon: number; country: string | null }>;
}

export interface ProposeCareLogInput {
  plantId: string;
  careType: CareType;
  date: string;
  note: string | null;
  summary: string;
}

export interface Meta {
  mock: boolean;
  model: string | null;
  latencyMs: number;
}
export interface Envelope<T> {
  result: T;
  meta: Meta;
}
export interface ApiErrorBody {
  error: { code: string; message: string; details: unknown };
}
