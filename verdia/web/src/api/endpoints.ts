import { apiGet, apiGetRaw, apiPost, type RequestOptions } from "./client";
import type {
  ApiEnvelope,
  CarePlanRequest,
  CarePlanResult,
  DailyNoteQuery,
  DailyNoteResult,
  DiagnoseRequest,
  DiagnoseResult,
  GeocodeResult,
  HealthResponse,
  IdentifyRequest,
  IdentifyResult,
  SearchResult,
  ToxicityRequest,
  ToxicityResult,
  WaterCheckRequest,
  WaterCheckResult,
  WeatherResult,
  WeedRequest,
  WeedResult,
} from "./types";
import type { Locale } from "../domain/types";

export type Call<T> = Promise<ApiEnvelope<T>>;

export const identify = (req: IdentifyRequest, o?: RequestOptions): Call<IdentifyResult> => apiPost("/identify", req, o);
export const diagnose = (req: DiagnoseRequest, o?: RequestOptions): Call<DiagnoseResult> => apiPost("/diagnose", req, o);
export const weed = (req: WeedRequest, o?: RequestOptions): Call<WeedResult> => apiPost("/weed", req, o);
export const waterCheck = (req: WaterCheckRequest, o?: RequestOptions): Call<WaterCheckResult> => apiPost("/water-check", req, o);
export const toxicity = (req: ToxicityRequest, o?: RequestOptions): Call<ToxicityResult> => apiPost("/toxicity", req, o);
export const carePlan = (req: CarePlanRequest, o?: RequestOptions): Call<CarePlanResult> => apiPost("/care-plan", req, o);

export const dailyNote = (q: DailyNoteQuery, o?: RequestOptions): Call<DailyNoteResult> =>
  apiGet(
    "/daily-note",
    {
      locale: q.locale,
      date: q.date,
      due: q.due,
      overdue: q.overdue,
      plants: q.plants?.length ? q.plants.slice(0, 10).map((p) => p.slice(0, 40)).join(",") : undefined,
      weather: q.weather,
      tMax: q.tMax,
      streak: q.streak,
      sick: q.sick,
    },
    o,
  );

export const weather = (lat: number, lon: number, o?: RequestOptions): Call<WeatherResult> => apiGet("/weather", { lat, lon }, o);
export const geocode = (q: string, locale: Locale, o?: RequestOptions): Call<GeocodeResult> => apiGet("/geocode", { q, locale }, o);
export const search = (q: string, locale: Locale, o?: RequestOptions): Call<SearchResult> => apiGet("/search", { q, locale }, o);
export const health = (o?: RequestOptions): Promise<HealthResponse> => apiGetRaw<HealthResponse>("/health", o);
