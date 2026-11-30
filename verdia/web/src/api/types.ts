// Copy of the HTTP contract (SPEC section 4). Do not invent fields.
import type {
  CareProfile,
  CareType,
  GardenType,
  Locale,
  PotType,
  ToxicitySummary,
  ToxLevel,
} from "../domain/types";

export type { CareProfile, ToxicitySummary, ToxLevel };

// ---------- Envelope ----------
export interface ApiMeta {
  mock: boolean;
  model: string | null;
  latencyMs: number;
}
export interface ApiEnvelope<T> {
  result: T;
  meta: ApiMeta;
}
export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "NOT_FOUND"
  | "REFUSED"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_INVALID"
  | "UPSTREAM_TIMEOUT"
  | "CONFIG_ERROR"
  | "INTERNAL"
  // client-side only codes
  | "NETWORK"
  | "TIMEOUT"
  | "ABORTED";

// ---------- Requests ----------
export interface ImageInput {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string; // base64, no data: prefix
}

export interface IdentifyRequest {
  images: ImageInput[];
  locale: Locale;
  context?: { lat: number | null; lon: number | null; gardenType: GardenType | null } | null;
}
export interface PlantContext {
  scientificName: string | null;
  commonName: string;
}
export interface DiagnoseRequest {
  images: ImageInput[];
  locale: Locale;
  plant?: PlantContext | null;
  symptomsNote?: string | null;
  gardenType?: GardenType | null;
}
export interface WeedRequest {
  images: ImageInput[];
  locale: Locale;
  lat?: number | null;
  lon?: number | null;
}
export interface WaterCheckRequest {
  images: ImageInput[];
  locale: Locale;
  plant?: PlantContext | null;
  potType?: PotType | null;
  lastWateredDaysAgo?: number | null;
  waterIntervalDays?: number | null;
}
export interface ToxicityRequest {
  images?: ImageInput[] | null;
  speciesName?: string | null;
  locale: Locale;
}
export interface CarePlanRequest {
  speciesName: string;
  locale: Locale;
}

// ---------- Results ----------
export interface IdentifyResult {
  status: "confident" | "likely" | "uncertain" | "not_plant";
  isPlant: boolean;
  imageQuality: "good" | "blurry" | "too_dark" | "too_far" | "multiple_plants" | "partial";
  top: {
    scientificName: string;
    commonNames: string[];
    family: string;
    confidence: number;
    reasoning: string;
  } | null;
  alternatives: Array<{
    scientificName: string;
    commonName: string;
    confidence: number;
    distinguishingFeature: string;
  }>;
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
    category:
      | "fungal"
      | "bacterial"
      | "viral"
      | "pest"
      | "nutrient"
      | "watering"
      | "light"
      | "temperature"
      | "physical"
      | "other";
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
  status: "confident" | "likely" | "uncertain" | "not_plant";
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
  status: "confident" | "likely" | "uncertain" | "not_plant";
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

// ---------- Chat ----------
export interface ProposeCareLogInput {
  plantId: string;
  careType: CareType;
  date: string;
  note: string | null;
  summary: string;
}

export type ChatTurn =
  | {
      role: "user";
      text: string;
      image?: ImageInput | null;
      toolResults?: Array<{ toolUseId: string; status: "confirmed" | "declined" | "pending" }>;
    }
  | { role: "assistant"; text: string; apiContent: unknown[] | null };

export interface GardenSummary {
  userName: string | null;
  location: string | null;
  weatherToday: { tMaxC: number; tMinC: number; precipMm: number; description: string } | null;
  gardens: Array<{ id: string; name: string; type: GardenType; plantCount: number }>;
  plants: Array<{
    id: string;
    nickname: string;
    commonName: string;
    scientificName: string | null;
    gardenId: string;
    health: import("../domain/types").HealthStatus;
    lastWatered: string | null;
    dueTasks: Array<{ type: CareType; nextDue: string }>;
    activeIssue: string | null;
  }>;
  premium: boolean;
}

export interface ChatRequest {
  messages: ChatTurn[];
  gardenSummary: GardenSummary;
  locale: Locale;
  today: string;
  timezone: string;
}

export type ChatStopReason = "end_turn" | "tool_use" | "max_tokens";

export interface ChatStartEvent {
  messageId: string;
  mock: boolean;
}
export interface ChatDeltaEvent {
  text: string;
}
export interface ChatProposalEvent {
  toolUseId: string;
  input: ProposeCareLogInput;
}
export interface ChatDoneEvent {
  stopReason: ChatStopReason;
  text: string;
  apiContent: unknown[];
}
export interface ChatErrorEvent {
  code: "REFUSED" | "UPSTREAM_ERROR" | "UPSTREAM_TIMEOUT" | "RATE_LIMITED" | "INTERNAL";
  message: string;
}

// ---------- Daily note, weather, geocode, search, health ----------
export interface DailyNoteResult {
  note: string;
  mood: "happy" | "thinking" | "worried" | "celebrating";
  tip: string | null;
}
export interface DailyNoteQuery {
  locale: Locale;
  date: string;
  due: number;
  overdue: number;
  plants?: string[];
  weather?: "sunny" | "cloudy" | "rain" | "snow" | "storm" | "unknown";
  tMax?: number;
  streak?: number;
  sick?: number;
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

export interface HealthResponse {
  status: "ok";
  mode: "live" | "mock";
  model: string;
  weather: "live" | "mock";
  version: string;
  time: string;
}
