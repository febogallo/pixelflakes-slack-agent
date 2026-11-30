import { z } from "zod";

export const GARDEN_TYPES = ["indoor_room", "office", "greenhouse", "balcony", "outdoor_garden"] as const;
export const POT_TYPES = ["plastic", "terracotta", "ceramic_glazed", "self_watering", "fabric", "in_ground", "hanging_basket"] as const;
export const CARE_TYPES = ["water", "fertilize", "mist", "prune", "rotate", "repot", "treatment"] as const;
export const HEALTH_STATUSES = ["thriving", "ok", "needs_attention", "sick", "recovering"] as const;

export const Locale = z.enum(["en", "es"]).default("en");
export const ImageInput = z.object({
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  data: z
    .string()
    .min(100)
    .max(7_000_000) // base64 without "data:" prefix
    .regex(/^[A-Za-z0-9+/=]+$/),
});
export const Images = z.array(ImageInput).min(1).max(3);
export const PlantContext = z
  .object({
    scientificName: z.string().max(120).nullable(),
    commonName: z.string().max(120),
  })
  .nullable()
  .default(null);
const GardenTypeEnum = z.enum(GARDEN_TYPES);

export const IdentifyRequest = z.object({
  images: Images,
  locale: Locale,
  context: z
    .object({
      lat: z.number().min(-90).max(90).nullable(),
      lon: z.number().min(-180).max(180).nullable(),
      gardenType: GardenTypeEnum.nullable(),
    })
    .nullable()
    .default(null),
});

export const DiagnoseRequest = z.object({
  images: Images,
  locale: Locale,
  plant: PlantContext,
  symptomsNote: z.string().max(500).nullable().default(null),
  gardenType: GardenTypeEnum.nullable().default(null),
});

export const WeedRequest = z.object({
  images: Images.max(2),
  locale: Locale,
  lat: z.number().min(-90).max(90).nullable().default(null),
  lon: z.number().min(-180).max(180).nullable().default(null),
});

export const WaterCheckRequest = z.object({
  images: Images.max(2),
  locale: Locale,
  plant: PlantContext,
  potType: z.enum(POT_TYPES).nullable().default(null),
  lastWateredDaysAgo: z.number().int().min(0).max(365).nullable().default(null),
  waterIntervalDays: z.number().int().min(1).max(120).nullable().default(null),
});

export const ToxicityRequest = z
  .object({
    images: Images.max(2).nullable().default(null),
    speciesName: z.string().min(2).max(120).nullable().default(null),
    locale: Locale,
  })
  .refine((v) => v.images !== null || v.speciesName !== null, {
    message: "Provide at least one of images or speciesName.",
    path: ["images"],
  });

export const CarePlanRequest = z.object({
  speciesName: z.string().min(2).max(120),
  locale: Locale,
});

// ---------- chat ----------
const LocalDateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const GardenSummary = z.object({
  userName: z.string().max(80).nullable(),
  location: z.string().max(120).nullable(),
  weatherToday: z
    .object({ tMaxC: z.number(), tMinC: z.number(), precipMm: z.number(), description: z.string().max(80) })
    .nullable(),
  // String limits keep the injected system-prompt context small (the client caps it at ~8 KB of JSON).
  gardens: z
    .array(
      z.object({
        id: z.string().max(64),
        name: z.string().max(80),
        type: GardenTypeEnum,
        plantCount: z.number().int().min(0).max(10_000),
      }),
    )
    .max(30),
  plants: z
    .array(
      z.object({
        id: z.string().max(64),
        nickname: z.string().max(80),
        commonName: z.string().max(160),
        scientificName: z.string().max(160).nullable(),
        gardenId: z.string().max(64),
        health: z.enum(HEALTH_STATUSES),
        lastWatered: LocalDateStr.nullable(),
        dueTasks: z.array(z.object({ type: z.enum(CARE_TYPES), nextDue: LocalDateStr })).max(20),
        activeIssue: z.string().max(200).nullable(),
      }),
    )
    .max(60),
  premium: z.boolean(),
});
export type GardenSummary = z.infer<typeof GardenSummary>;

const ChatTurn = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    text: z.string().max(4000),
    image: ImageInput.nullable().default(null),
    toolResults: z
      .array(z.object({ toolUseId: z.string().max(128), status: z.enum(["confirmed", "declined", "pending"]) }))
      .max(20)
      .default([]),
  }),
  z.object({
    role: z.literal("assistant"),
    text: z.string().max(20000),
    // SPEC-AMBIGUITY: spec shows `.nullable()` (key required); we also accept a missing key as null.
    apiContent: z.array(z.unknown()).nullable().default(null),
  }),
]);
export type ChatTurn = z.infer<typeof ChatTurn>;

export const ChatRequest = z.object({
  messages: z
    .array(ChatTurn)
    .min(1)
    .max(40)
    .refine((m) => m[m.length - 1]?.role === "user", { message: "The last message must have role 'user'." }),
  gardenSummary: GardenSummary,
  locale: Locale,
  today: LocalDateStr,
  timezone: z.string().max(64),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

// ---------- queries ----------
const csv = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []))
  .pipe(z.array(z.string().max(40)).max(10));

export const DailyNoteQuery = z.object({
  locale: Locale,
  date: LocalDateStr,
  // SPEC-AMBIGUITY: spec lists due/overdue without "optional" or default; we default them to 0 to be lenient.
  due: z.coerce.number().int().min(0).default(0),
  overdue: z.coerce.number().int().min(0).default(0),
  plants: csv,
  weather: z.enum(["sunny", "cloudy", "rain", "snow", "storm", "unknown"]).default("unknown"),
  tMax: z.coerce.number().optional(),
  streak: z.coerce.number().int().min(0).default(0),
  sick: z.coerce.number().int().min(0).default(0),
});
export type DailyNoteQuery = z.infer<typeof DailyNoteQuery>;

export const WeatherQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export const GeocodeQuery = z.object({
  q: z.string().min(2).max(80),
  locale: Locale,
});

export const SearchQuery = z.object({
  q: z.string().min(2).max(100),
  locale: Locale,
});

export const ProposeCareLogInputSchema = z.object({
  plantId: z.string().min(1),
  careType: z.enum(CARE_TYPES),
  date: LocalDateStr,
  note: z.string().nullable(),
  summary: z.string().min(1),
});
export type ProposeCareLogInput = z.infer<typeof ProposeCareLogInputSchema>;

export type IdentifyRequest = z.infer<typeof IdentifyRequest>;
export type DiagnoseRequest = z.infer<typeof DiagnoseRequest>;
export type WeedRequest = z.infer<typeof WeedRequest>;
export type WaterCheckRequest = z.infer<typeof WaterCheckRequest>;
export type ToxicityRequest = z.infer<typeof ToxicityRequest>;
export type CarePlanRequest = z.infer<typeof CarePlanRequest>;
