import { describe, expect, it } from "vitest";
import { applyCalibration, bandFromLux, bandFromLuma, barPosition, ema, luxFromLuma, meanLuminance } from "../lib/lightMeter";

describe("lightMeter mapping (SPEC 9.2)", () => {
  it("maps camera luminance to bands at the documented thresholds", () => {
    expect(bandFromLuma(59.9)).toBe("low");
    expect(bandFromLuma(60)).toBe("medium");
    expect(bandFromLuma(119)).toBe("medium");
    expect(bandFromLuma(120)).toBe("bright_indirect");
    expect(bandFromLuma(189)).toBe("bright_indirect");
    expect(bandFromLuma(190)).toBe("direct");
  });
  it("interpolates lux piecewise-linearly through the anchor points", () => {
    expect(luxFromLuma(0)).toBe(50);
    expect(luxFromLuma(60)).toBe(1000);
    expect(luxFromLuma(120)).toBe(5000);
    expect(luxFromLuma(190)).toBe(20000);
    expect(luxFromLuma(255)).toBe(50000);
    expect(luxFromLuma(90)).toBe(3000);
  });
  it("maps sensor lux to bands", () => {
    expect([500, 1000, 4999, 5000, 19999, 20000].map(bandFromLux)).toEqual(["low", "medium", "medium", "bright_indirect", "bright_indirect", "direct"]);
  });
  it("averages luminance, smooths with an EMA and clamps calibration", () => {
    expect(meanLuminance([255, 255, 255, 255, 0, 0, 0, 255])).toBeCloseTo(127.5, 5);
    expect(ema(null, 100)).toBe(100);
    expect(ema(100, 200, 0.3)).toBeCloseTo(130, 5);
    expect(applyCalibration(200, 2)).toBe(255);
    expect(applyCalibration(100, 0.5)).toBe(50);
  });
  it("positions the bar inside its band quarter", () => {
    expect(barPosition(0)).toBe(0);
    expect(barPosition(3000)).toBeCloseTo(0.25 + 0.25 * 0.5, 5);
    expect(barPosition(100000)).toBe(1);
  });
});
