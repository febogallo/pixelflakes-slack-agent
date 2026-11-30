// Section 3 of the spec, verbatim field names.
import type {
  DiagnoseResult,
  IdentifyResult,
  ProposeCareLogInput,
  ToxicityResult,
  WaterCheckResult,
  WeatherResult,
  DailyNoteResult,
  WeedResult,
} from "../api/types";

export type {
  DiagnoseResult,
  IdentifyResult,
  ProposeCareLogInput,
  ToxicityResult,
  WaterCheckResult,
  WeatherResult,
  DailyNoteResult,
  WeedResult,
};

export type ID = string;
export type ISODateTime = string;
export type LocalDate = string;
export type Locale = "en" | "es";

export type LightBand = "low" | "medium" | "bright_indirect" | "direct";
export type CareType = "water" | "fertilize" | "mist" | "prune" | "rotate" | "repot" | "treatment";
export type HealthStatus = "thriving" | "ok" | "needs_attention" | "sick" | "recovering";
export type GardenType = "indoor_room" | "office" | "greenhouse" | "balcony" | "outdoor_garden";
export type PotType =
  | "plastic"
  | "terracotta"
  | "ceramic_glazed"
  | "self_watering"
  | "fabric"
  | "in_ground"
  | "hanging_basket";
export type ToxLevel = "non_toxic" | "mild" | "moderate" | "severe" | "unknown";
export type ScanMode = "identify" | "diagnose" | "weed" | "water" | "toxicity";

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

export interface Garden {
  id: ID;
  name: string;
  type: GardenType;
  icon: string;
  covered: boolean;
  lightBand: LightBand | null;
  sortOrder: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface Plant {
  id: ID;
  gardenId: ID;
  nickname: string;
  scientificName: string | null;
  commonName: string;
  family: string | null;
  coverPhotoId: ID | null;
  careProfile: CareProfile;
  careProfileSource: "identify" | "care_plan" | "default" | "demo";
  toxicity: ToxicitySummary | null;
  pot: { type: PotType; sizeCm: number | null; hasDrainage: boolean };
  placement: { lightBand: LightBand | null; lightLux: number | null; nearWindow: boolean };
  health: HealthStatus;
  source: "identify" | "manual" | "search" | "wishlist" | "demo";
  scanId: ID | null;
  acquiredAt: LocalDate | null;
  notes: string;
  funFact: string | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  archivedAt: ISODateTime | null;
}

export interface Photo {
  id: ID;
  plantId: ID | null;
  blob: Blob;
  thumb: Blob;
  width: number;
  height: number;
  takenAt: ISODateTime;
}

export interface CareAdjustment {
  factor:
    | "season"
    | "pot_type"
    | "pot_size"
    | "light"
    | "heat"
    | "humidity"
    | "rain"
    | "dormancy"
    | "user_override"
    | "water_check";
  multiplier: number | null;
  shiftDays: number | null;
  reasonKey: string;
}

export interface CareTask {
  id: ID;
  plantId: ID;
  type: CareType;
  origin: "schedule" | "treatment" | "manual";
  baseIntervalDays: number | null;
  userIntervalDays: number | null;
  intervalDays: number | null;
  nextDue: LocalDate;
  lastDoneAt: ISODateTime | null;
  status: "active" | "paused" | "completed";
  pausedReason: "dormancy" | "user" | null;
  adjustments: CareAdjustment[];
  treatment: {
    treatmentPlanId: ID;
    stepOrder: number;
    title: string;
    instructions: string;
    repeatEveryDays: number | null;
    remainingOccurrences: number;
  } | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface CareLog {
  id: ID;
  plantId: ID;
  taskId: ID | null;
  type: CareType;
  action: "done" | "skipped" | "snoozed";
  at: ISODateTime;
  forDate: LocalDate;
  note: string | null;
  source: "user" | "chat" | "water_check" | "treatment";
  photoId: ID | null;
}

export interface JournalEntry {
  id: ID;
  plantId: ID;
  date: LocalDate;
  kind: "note" | "photo" | "health" | "diagnosis" | "added" | "milestone";
  text: string | null;
  photoIds: ID[];
  health: HealthStatus | null;
  heightCm: number | null;
  diagnosisId: ID | null;
  createdAt: ISODateTime;
}

export interface Diagnosis {
  id: ID;
  plantId: ID | null;
  scanId: ID;
  photoIds: ID[];
  result: DiagnoseResult;
  status: "active" | "resolved" | "dismissed";
  treatmentPlanId: ID | null;
  createdAt: ISODateTime;
  resolvedAt: ISODateTime | null;
}

export interface TreatmentStep {
  order: number;
  title: string;
  instructions: string;
  dayOffset: number;
  repeatEveryDays: number | null;
  occurrences: number;
  careType: CareType;
  taskId: ID | null;
  completedOccurrences: number;
}

export interface TreatmentPlan {
  id: ID;
  diagnosisId: ID;
  plantId: ID;
  title: string;
  summary: string;
  steps: TreatmentStep[];
  prevention: string[];
  startedOn: LocalDate;
  status: "active" | "completed" | "abandoned";
  completedAt: ISODateTime | null;
}

export interface ScanRecord {
  id: ID;
  mode: ScanMode;
  createdAt: ISODateTime;
  photoIds: ID[];
  plantId: ID | null;
  input: { speciesName: string | null };
  result: IdentifyResult | DiagnoseResult | WeedResult | WaterCheckResult | ToxicityResult;
  isDemo: boolean;
}

export interface ChatThread {
  id: ID;
  title: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface CareLogProposal {
  toolUseId: string;
  input: ProposeCareLogInput;
  status: "pending" | "confirmed" | "declined";
  careLogId: ID | null;
  resolvedAt: ISODateTime | null;
}

export interface ChatMessage {
  id: ID;
  threadId: ID;
  role: "user" | "assistant";
  text: string;
  photoId: ID | null;
  createdAt: ISODateTime;
  status: "complete" | "streaming" | "error" | "refused" | "aborted";
  apiContent: unknown[] | null;
  proposals: CareLogProposal[];
}

export interface WishlistItem {
  id: ID;
  commonName: string;
  scientificName: string | null;
  note: string;
  photoId: ID | null;
  careProfile: CareProfile | null;
  toxicity: ToxicitySummary | null;
  priority: "low" | "medium" | "high";
  source: "identify" | "search" | "weed" | "manual";
  addedAt: ISODateTime;
}

export type MilestoneKey =
  | "first_plant"
  | "plants_5"
  | "plants_10"
  | "plants_25"
  | "first_identification"
  | "first_diagnosis"
  | "first_garden_extra"
  | "streak_7"
  | "streak_30"
  | "care_logs_50"
  | "care_logs_200"
  | "plant_recovered"
  | "plant_anniversary_1m"
  | "plant_anniversary_1y"
  | "first_journal_photo"
  | "first_chat";

export interface Memory {
  id: ID;
  kind: "milestone" | "chapter";
  milestoneKey: MilestoneKey | null;
  title: string;
  body: string;
  date: LocalDate;
  plantIds: ID[];
  photoIds: ID[];
  coverPhotoId: ID | null;
  createdAt: ISODateTime;
  lastSharedAt: ISODateTime | null;
}

export interface PremiumState {
  active: boolean;
  plan: "weekly" | "yearly" | null;
  trialEndsAt: ISODateTime | null;
  startedAt: ISODateTime | null;
  mock: true;
}

export interface Settings {
  version: 1;
  locale: Locale;
  units: "metric" | "imperial";
  theme: "system" | "light" | "dark";
  onboardingCompleted: boolean;
  goals: Array<"identify" | "keep_alive" | "diagnose" | "pet_safety" | "garden_outdoor" | "journal">;
  experience: "beginner" | "some" | "expert";
  location: { lat: number; lon: number; label: string; source: "gps" | "search" } | null;
  hemisphere: "auto" | "north" | "south";
  reminderTime: string;
  notificationsEnabled: boolean;
  lastNotifiedDate: LocalDate | null;
  lightCalibration: number;
  premium: PremiumState;
}

export type QuotaFeature = "identify" | "diagnose" | "quickScan" | "chat";
export interface Usage {
  version: 1;
  weekStart: LocalDate;
  identify: number;
  diagnose: number;
  quickScan: number;
  dayStart: LocalDate;
  chat: number;
}

export interface MetaRecords {
  weather: { lat: number; lon: number; data: WeatherResult; fetchedAt: ISODateTime };
  dailyNote: { date: LocalDate; locale: Locale; data: DailyNoteResult };
  milestones: Partial<Record<MilestoneKey, ISODateTime>>;
  lastEngineRun: LocalDate;
  recentSearches: string[];
}
