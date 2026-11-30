import { beforeEach, describe, expect, it } from "vitest";
import { canUse, consume, FREE_LIMITS, readUsage, resetUsage } from "../domain/quota";
import { updateSettings, reloadSettings } from "../state/settingsStore";

// Wednesday 2026-07-15 10:00 local
const wed = new Date(2026, 6, 15, 10, 0);
const nextMon = new Date(2026, 6, 20, 9, 0);
const thu = new Date(2026, 6, 16, 9, 0);

beforeEach(() => {
  localStorage.clear();
  reloadSettings();
  resetUsage();
});

describe("quota", () => {
  it("allows 3 identifies for free and blocks the 4th", () => {
    for (let i = 0; i < 3; i++) {
      expect(canUse("identify", wed).allowed).toBe(true);
      consume("identify", wed);
    }
    const c = canUse("identify", wed);
    expect(c.allowed).toBe(false);
    expect(c.remaining).toBe(0);
    expect(c.resetsOn).toBe("2026-07-20");
  });
  it("limits per feature", () => {
    expect(FREE_LIMITS).toEqual({ identify: 3, diagnose: 2, quickScan: 5, chat: 15 });
    expect(canUse("diagnose", wed).remaining).toBe(2);
    expect(canUse("quickScan", wed).remaining).toBe(5);
    expect(canUse("chat", wed).remaining).toBe(15);
  });
  it("premium is unlimited", () => {
    for (let i = 0; i < 5; i++) consume("identify", wed);
    expect(canUse("identify", wed).allowed).toBe(false);
    updateSettings({
      premium: { active: true, plan: "weekly", trialEndsAt: new Date(wed.getTime() + 7 * 86400_000).toISOString(), startedAt: wed.toISOString(), mock: true },
    });
    const c = canUse("identify", wed);
    expect(c.allowed).toBe(true);
    expect(c.remaining).toBeNull();
  });
  it("stays premium after the trial while a plan is set, ends when cancelled", () => {
    updateSettings({
      premium: { active: true, plan: "yearly", trialEndsAt: new Date(2020, 0, 1).toISOString(), startedAt: null, mock: true },
    });
    expect(canUse("chat", wed).remaining).toBeNull();
    updateSettings({ premium: { active: false, plan: null, trialEndsAt: null, startedAt: null, mock: true } });
    expect(canUse("chat", wed).remaining).toBe(15);
  });
  it("weekly counters roll over on Monday, chat resets daily", () => {
    for (let i = 0; i < 3; i++) consume("identify", wed);
    for (let i = 0; i < 15; i++) consume("chat", wed);
    expect(canUse("chat", wed).allowed).toBe(false);
    expect(canUse("identify", thu).allowed).toBe(false); // same week
    expect(canUse("chat", thu).allowed).toBe(true); // next day
    expect(canUse("chat", thu).remaining).toBe(15);
    expect(canUse("identify", nextMon).remaining).toBe(3);
    expect(readUsage(nextMon).weekStart).toBe("2026-07-20");
  });
  it("only consume() counts: failed calls (never consumed) leave the quota intact", () => {
    const before = canUse("identify", wed).remaining;
    // a scan that failed would simply not call consume()
    expect(canUse("identify", wed).remaining).toBe(before);
    consume("identify", wed);
    expect(canUse("identify", wed).remaining).toBe((before as number) - 1);
  });
  it("survives corrupted storage", () => {
    localStorage.setItem("verdia.usage", "{not json");
    expect(canUse("identify", wed).remaining).toBe(3);
  });
});
