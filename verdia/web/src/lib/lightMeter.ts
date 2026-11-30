// SPEC 9.2: light meter. AmbientLightSensor when available, otherwise rear-camera frame luminance.
import type { ISODateTime, LightBand } from "../domain/types";

export interface Reading {
  band: LightBand;
  lux: number;
  source: "camera" | "sensor";
  at: ISODateTime;
}

export const BAND_ORDER: LightBand[] = ["low", "medium", "bright_indirect", "direct"];
/** Lower bounds (lux) of each band, used for the range labels. */
export const BAND_RANGE: Record<LightBand, { min: number; max: number | null }> = {
  low: { min: 0, max: 1000 },
  medium: { min: 1000, max: 5000 },
  bright_indirect: { min: 5000, max: 20000 },
  direct: { min: 20000, max: null },
};

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Rec. 709 relative luminance of an RGBA buffer, averaged, 0..255. */
export function meanLuminance(data: ArrayLike<number>): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i + 2 < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    n++;
  }
  return n ? sum / n : 0;
}

export function ema(prev: number | null, next: number, alpha = 0.3): number {
  return prev == null ? next : prev + alpha * (next - prev);
}

export function applyCalibration(y: number, calibration: number): number {
  return clamp(y * calibration, 0, 255);
}

/** Camera mapping: Yc < 60 low, < 120 medium, < 190 bright_indirect, else direct. */
export function bandFromLuma(yc: number): LightBand {
  return yc < 60 ? "low" : yc < 120 ? "medium" : yc < 190 ? "bright_indirect" : "direct";
}

const POINTS: Array<[number, number]> = [
  [0, 50],
  [60, 1000],
  [120, 5000],
  [190, 20000],
  [255, 50000],
];

/** Piecewise-linear luminance → estimated lux (0→50, 60→1000, 120→5000, 190→20000, 255→50000). */
export function luxFromLuma(yc: number): number {
  const y = clamp(yc, 0, 255);
  for (let i = 1; i < POINTS.length; i++) {
    const [x1, v1] = POINTS[i];
    const [x0, v0] = POINTS[i - 1];
    if (y <= x1) return Math.round(v0 + ((y - x0) / (x1 - x0)) * (v1 - v0));
  }
  return 50000;
}

/** Sensor mapping: < 1,000 low; < 5,000 medium; < 20,000 bright_indirect; else direct. */
export function bandFromLux(lux: number): LightBand {
  return lux < 1000 ? "low" : lux < 5000 ? "medium" : lux < 20000 ? "bright_indirect" : "direct";
}

/** 0..1 position of a lux value along the 4-segment bar (each band fills a quarter). */
export function barPosition(lux: number): number {
  const band = bandFromLux(lux);
  const i = BAND_ORDER.indexOf(band);
  const { min, max } = BAND_RANGE[band];
  const top = max ?? 50000;
  return clamp((i + clamp((lux - min) / (top - min), 0, 1)) / 4, 0, 1);
}

export type LightMeterErrorCode = "denied" | "unsupported" | "failed";
export class LightMeterError extends Error {
  constructor(public code: LightMeterErrorCode, message?: string) {
    super(message ?? code);
    this.name = "LightMeterError";
  }
}

export interface LightMeterOptions {
  /** Read on every tick so the calibration slider applies live. */
  getCalibration?: () => number;
  /** Optional <video> that receives the camera stream as a live preview. */
  video?: HTMLVideoElement | null;
  /** Skip the AmbientLightSensor even when present (tests). */
  forceCamera?: boolean;
  intervalMs?: number;
}

interface AmbientSensor extends EventTarget {
  illuminance: number;
  start(): void;
  stop(): void;
}

function trySensor(onReading: (r: Reading) => void): Promise<(() => void) | null> {
  const Ctor = (window as unknown as { AmbientLightSensor?: new (o: { frequency: number }) => AmbientSensor }).AmbientLightSensor;
  if (!Ctor) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    let sensor: AmbientSensor;
    try {
      sensor = new Ctor({ frequency: 2 });
    } catch {
      resolve(null);
      return;
    }
    const stop = () => {
      try {
        sensor.stop();
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        stop();
        resolve(null);
      }
    }, 1500);
    sensor.addEventListener("reading", () => {
      const lux = sensor.illuminance;
      if (typeof lux !== "number" || !Number.isFinite(lux)) return;
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(stop);
      }
      onReading({ band: bandFromLux(lux), lux: Math.round(lux), source: "sensor", at: new Date().toISOString() });
    });
    sensor.addEventListener("error", () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        stop();
        resolve(null);
      }
    });
    try {
      sensor.start();
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

/**
 * Starts the meter and resolves with `stop()` once the first source is running.
 * Rejects with LightMeterError("denied" | "unsupported" | "failed").
 */
export async function startLightMeter(onReading: (r: Reading) => void, opts: LightMeterOptions = {}): Promise<() => void> {
  if (!opts.forceCamera) {
    const stopSensor = await trySensor(onReading);
    if (stopSensor) return stopSensor;
  }
  const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
  if (!md?.getUserMedia) throw new LightMeterError("unsupported");
  let stream: MediaStream;
  try {
    stream = await md.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 640 } }, audio: false });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : "";
    if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") throw new LightMeterError("denied");
    if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotSupportedError") throw new LightMeterError("unsupported");
    throw new LightMeterError("failed");
  }
  const track = stream.getVideoTracks()[0];
  try {
    await track?.applyConstraints({ advanced: [{ exposureMode: "manual" } as MediaTrackConstraintSet] });
  } catch {
    /* many devices reject manual exposure: ignore */
  }
  const video = opts.video ?? document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    /* autoplay can be blocked; frames may still arrive */
  }
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let avg: number | null = null;
  const tick = () => {
    if (!ctx || video.readyState < 2) return;
    ctx.drawImage(video, 0, 0, 64, 48);
    const y = meanLuminance(ctx.getImageData(0, 0, 64, 48).data);
    avg = ema(avg, y, 0.3);
    const yc = applyCalibration(avg, opts.getCalibration?.() ?? 1);
    onReading({ band: bandFromLuma(yc), lux: luxFromLuma(yc), source: "camera", at: new Date().toISOString() });
  };
  const timer = window.setInterval(tick, opts.intervalMs ?? 250);
  return () => {
    window.clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };
}
