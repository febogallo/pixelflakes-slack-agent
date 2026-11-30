import { afterEach, describe, expect, it, vi } from "vitest";
import { clearWeatherCache, wmoToKind } from "../src/services/weather.js";
import { api } from "./helpers.js";

afterEach(() => {
  vi.unstubAllGlobals();
  clearWeatherCache();
});

const KINDS = ["sunny", "cloudy", "fog", "rain", "snow", "storm", "unknown"];

describe("weather", () => {
  it("WMO mapping", () => {
    expect(wmoToKind(0)).toBe("sunny");
    expect(wmoToKind(1)).toBe("sunny");
    expect(wmoToKind(3)).toBe("cloudy");
    expect(wmoToKind(45)).toBe("fog");
    expect(wmoToKind(61)).toBe("rain");
    expect(wmoToKind(81)).toBe("rain");
    expect(wmoToKind(75)).toBe("snow");
    expect(wmoToKind(86)).toBe("snow");
    expect(wmoToKind(95)).toBe("storm");
    expect(wmoToKind(30)).toBe("unknown");
    expect(wmoToKind(null)).toBe("unknown");
  });

  it("missing or invalid lat/lon -> 400", async () => {
    expect((await api().get("/api/weather").query({ lon: 1 })).status).toBe(400);
    expect((await api().get("/api/weather").query({ lat: 95, lon: 1 })).status).toBe(400);
    expect((await api().get("/api/weather").query({ lat: "abc", lon: 1 })).status).toBe(400);
  });

  it("mock fixture: 7 days, sunny / rain / hot", async () => {
    const res = await api().get("/api/weather").query({ lat: 40.4, lon: -3.7 });
    expect(res.status).toBe(200);
    expect(res.body.meta.model).toBeNull();
    const d = res.body.result.daily;
    expect(d).toHaveLength(7);
    for (const x of d) expect(KINDS).toContain(x.kind);
    expect(d[0]).toMatchObject({ tMaxC: 24, kind: "sunny" });
    expect(d[1]).toMatchObject({ precipMm: 8, kind: "rain" });
    expect(d[2].tMaxC).toBe(33);
    expect(res.body.result.current.humidity).toBe(35);
  });

  it("live path normalizes Open-Meteo JSON (fetch mocked, no network) and caches", async () => {
    const payload = {
      timezone: "Europe/London",
      current: { temperature_2m: 11.2, relative_humidity_2m: 80, precipitation: 0.1, weather_code: 61, is_day: 0 },
      daily: {
        time: ["2026-11-30", "2026-12-01"],
        temperature_2m_max: [12, 9],
        temperature_2m_min: [6, 3],
        precipitation_sum: [3.2, 0],
        precipitation_probability_max: [80, null],
        relative_humidity_2m_mean: [78, 70],
        uv_index_max: [1.2, 1.5],
        weather_code: [63, 3],
      },
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const app = api({ mockWeather: false });
    const res = await app.get("/api/weather").query({ lat: 51.5, lon: -0.12 });
    expect(res.status).toBe(200);
    expect(res.body.result.timezone).toBe("Europe/London");
    expect(res.body.result.current).toMatchObject({ tempC: 11.2, kind: "rain", isDay: false });
    expect(res.body.result.daily[0]).toMatchObject({ date: "2026-11-30", kind: "rain", precipProb: 80 });
    expect(res.body.result.daily[1]).toMatchObject({ precipProb: null, kind: "cloudy" });
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("api.open-meteo.com/v1/forecast?latitude=51.5&longitude=-0.12");
    await app.get("/api/weather").query({ lat: 51.501, lon: -0.121 }); // same rounded key
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("upstream failure -> 502 UPSTREAM_ERROR; timeout -> 504", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })));
    const res = await api({ mockWeather: false }).get("/api/weather").query({ lat: 1, lon: 2 });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("UPSTREAM_ERROR");
    clearWeatherCache();
    vi.stubGlobal("fetch", vi.fn(async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }));
    const t = await api({ mockWeather: false }).get("/api/weather").query({ lat: 3, lon: 4 });
    expect(t.status).toBe(504);
    expect(t.body.error.code).toBe("UPSTREAM_TIMEOUT");
  });
});

describe("geocode", () => {
  it("q < 2 chars -> 400", async () => {
    expect((await api().get("/api/geocode").query({ q: "a" })).status).toBe(400);
  });
  it("mock -> places[]", async () => {
    const res = await api().get("/api/geocode").query({ q: "Madrid" });
    expect(res.status).toBe(200);
    expect(res.body.result.places.length).toBeGreaterThan(0);
    expect(res.body.result.places[0]).toHaveProperty("label");
    expect(res.body.meta.model).toBeNull();
  });
  it("live path builds labels (fetch mocked)", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ results: [{ name: "Leeds", admin1: "England", country: "United Kingdom", latitude: 53.8, longitude: -1.55 }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await api({ mockWeather: false }).get("/api/geocode").query({ q: "Leeds", locale: "en" });
    expect(res.body.result.places).toEqual([{ label: "Leeds, England, United Kingdom", lat: 53.8, lon: -1.55, country: "United Kingdom" }]);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("language=en");
  });
});
