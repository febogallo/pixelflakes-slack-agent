import request from "supertest";
import { createApp } from "../src/app.js";
import { loadConfig, type Config } from "../src/config.js";

export function makeApp(overrides: Partial<Config> = {}) {
  return createApp(loadConfig(process.env, overrides));
}

export function api(overrides: Partial<Config> = {}) {
  return request(makeApp(overrides));
}

export interface SseEvent {
  event: string;
  data: any;
}

export function parseSse(text: string): SseEvent[] {
  const events: SseEvent[] = [];
  for (const block of text.split("\n\n")) {
    let event = "";
    let data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("event: ")) event = line.slice(7);
      else if (line.startsWith("data: ")) data += line.slice(6);
    }
    if (event) events.push({ event, data: data ? JSON.parse(data) : null });
  }
  return events;
}

export function gardenSummary(plants: Array<{ id: string; nickname: string; commonName?: string }> = []) {
  return {
    userName: null,
    location: null,
    weatherToday: null,
    gardens: [{ id: "g1", name: "My home", type: "indoor_room", plantCount: plants.length }],
    plants: plants.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      commonName: p.commonName ?? "Boston fern",
      scientificName: null,
      gardenId: "g1",
      health: "ok",
      lastWatered: null,
      dueTasks: [],
      activeIssue: null,
    })),
    premium: false,
  };
}
