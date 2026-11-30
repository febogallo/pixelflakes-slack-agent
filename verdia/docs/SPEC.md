# Verdia: Product and Technical Specification (MVP)

Status: v1.0, the build reference for tasks T2 to T5.
Scope: a mobile-first web app (PWA) that does the job of a plant identification and care app on the App Store. The brand is original: the app is **Verdia** and its guide is **Moss**, a friendly moss-ball mascot. Do not use competitor names, copy, screenshots, colours or mascot art anywhere in the code, assets or copy.

Two developers build in parallel from this document: one on the server (T2), one on the web app (T3/T4). Treat every name in sections 3, 4 and 5 as a contract: field names, enum values, routes, event names and error codes. If something is ambiguous, follow the most literal reading and leave a `// SPEC-AMBIGUITY:` comment. Do not invent new contract fields.

---

## 0. Fixed technical decisions (not up for debate)

| Area | Decision |
|---|---|
| Repo layout | `verdia/` monorepo with npm workspaces `server/` and `web/`. Node 22 (`.nvmrc` = `22`). TypeScript everywhere (`strict: true`). The repo root holds an unrelated Slack bot. Never touch files outside `verdia/`. |
| Server | Express 4 + `@anthropic-ai/sdk` (latest) + `zod`, run with `tsx`. Port **8787** (`PORT` env overrides). |
| Images | Sent as base64 JSON. The client downscales to a longest edge of at most **1568 px**, JPEG quality 0.85, and strips EXIF via a canvas re-encode. |
| AI key | `ANTHROPIC_API_KEY`. If it is missing, or `MOCK=1`, the server runs in **MOCK mode** and returns realistic canned responses. Every endpoint must work in mock mode. |
| Model | `claude-opus-5-5` for every call. |
| Vision | Image content blocks `{type:"image", source:{type:"base64", media_type, data}}`, placed **before** the text block in the user turn. |
| Structured output | `client.messages.create({ ..., output_config: { effort, format: { type: "json_schema", schema } } })`. No assistant prefill (it returns a 400). No `temperature`/`top_p`/`top_k`. No `thinking` param: thinking is always on for this model and is controlled only with `output_config.effort`. |
| Effort | `"low"` for the simple scanners (weed, water-check, toxicity), search, daily-note and chat. `"medium"` for identify, diagnose and care-plan. |
| Refusals | After every call, check `stop_reason === "refusal"` before reading `content`, and return HTTP 422 `REFUSED` (see 4.2). For streaming chat, send an SSE `error` event with code `REFUSED`. |
| Chat | `client.messages.stream(...)`, relayed to the browser as SSE. The user's garden summary is injected into the system prompt. Care logging goes through the client tool `propose_care_log`. The client renders each proposal as a Confirm button. **The server never stores user data.** |
| Weather | Open-Meteo (no key), called by the server via `GET /api/weather?lat&lon`. |
| Web | Vite + React 18 + TypeScript + react-router-dom v6. Mobile-first PWA (manifest plus a simple service worker). |
| Client storage | IndexedDB via `idb` for all entities. Settings and usage go in `localStorage`. |
| Notifications | An in-app task list, plus Notification API reminders **while a tab or installed PWA is open**. Limitation: there is no background push in the MVP, so reminders do not fire when the app is closed. iOS shows notifications only for an installed PWA (16.4+). |
| Light meter | `getUserMedia` on the rear camera, average frame luminance on a canvas, mapped to a lux band. Uses `AmbientLightSensor` instead where it is available. |
| Care engine | Deterministic client code with no LLM (section 7). |
| i18n | English (`en`) and Spanish (`es`) via `i18next` + `react-i18next`. Structured so more locales are a JSON file away. |
| Payments | None. The premium paywall is a UI-only mock. |

---

## 1. Product overview

### 1.1 Positioning
Verdia helps everyday plant owners identify plants, keep them alive and enjoy the journey. You point the camera, get an answer, and receive a schedule that adapts to your home and your weather. Moss, a round moss ball with a sprout on top, is the encouraging, slightly nerdy guide who remembers your garden.

### 1.2 Personas
1. **Lucía, new plant parent (28, flat in Madrid, Spanish UI).** She owns 4 to 8 houseplants, forgets to water, and panics when leaves yellow. She needs reminders, quick diagnoses and reassurance.
2. **Tom, balcony and garden hobbyist (45, UK).** He has outdoor beds and a balcony. He wants to know weed or wildflower, and he wants watering that reacts to rain. He keeps a photo journal of growth.
3. **Priya, pet owner (34, cat and dog).** She buys plants on impulse and must know whether they are safe for her pets. She uses the toxicity scanner and wishlist before buying.
4. **Demo visitor.** Arrives from a link and needs to grasp the value in under 30 seconds through "See example" (a sick Monstera), with no camera and no signup.

### 1.3 Brand
- Voice: warm, brief, practical, light humour, never preachy. Moss speaks in the first person ("I spotted…").
- Palette (original): `--verdia-forest #1F4D3A`, `--verdia-moss #7FA650`, `--verdia-cream #F6F3EA`, `--verdia-clay #D9774B` (accent and alerts), `--verdia-ink #1B1F1D`, `--verdia-mist #DDE7DF`. Provide dark-mode equivalents.
- Moss art: an inline SVG component `<Moss mood="happy|thinking|worried|celebrating" size>` built from a green circle with fuzzy edges (an SVG turbulence filter), two dot eyes, a small two-leaf sprout and a mouth that varies by mood. Hand-made, no external assets.
- Typeface: Google Font "Nunito" (headings and UI). Fallback `system-ui`.

### 1.4 Feature list: MVP vs later

| # | Feature | MVP | Notes / later |
|---|---|---|---|
| F1 | AI identification from photo (1 to 3 photos), confidence, up to 3 alternatives | MVP | Later: plant parts, organ selection |
| F2 | Disease diagnosis from photo, step-by-step treatment plan, adds treatment tasks to the schedule | MVP | |
| F3 | Weed vs wildflower detection | MVP | |
| F4 | Light meter (camera luminance to lux band, AmbientLightSensor fallback) | MVP | Later: per-device calibration DB |
| F5 | Smart care plans and reminders (water, fertilise, mist, prune, rotate, repot), adjusted by needs, season, pot, room and weather | MVP | Later: Web Push when closed |
| F6 | Multi-garden management (rooms, balcony, garden, greenhouse, office) | MVP | Later: sharing with household |
| F7 | Plant health tracking and photo journal (care history, growth photos) | MVP | Later: time-lapse |
| F8 | Wishlist | MVP | Later: shop links |
| F9 | Weather integration (Open-Meteo) | MVP | |
| F10 | Moss chat with saved history and garden memory; logs care only after the user confirms | MVP | Later: voice |
| F11 | Daily Moss care note | MVP | |
| F12 | Garden Memories (milestones, chapters, shareable PNG cards) | MVP | Later: animated recap |
| F13 | Global search (species, care tips, diseases) plus local plants and journal | MVP | |
| F14 | Water-need scanner (photo of soil or plant) | MVP | |
| F15 | Toxicity scanner (pets, children) | MVP | |
| F16 | "See example" demo with a sick Monstera (no AI call, no quota) | MVP | |
| F17 | Milestone celebrations | MVP | |
| F18 | Premium tier: free quotas, weekly/yearly plans, 7-day trial, **mock paywall** | MVP (mock) | Later: real billing (Stripe) and server-side quota |
| F19 | Onboarding | MVP | |
| F20 | i18n EN and ES | MVP | Later: 18 more locales |
| F21 | Data export/import (JSON) and "delete all data" | MVP | Required because all data is local |
| L1 | Accounts and cloud sync | Later | |
| L2 | Community / expert consult | Later | |
| L3 | Server-side model fallbacks on refusal (`fallbacks: "default"` beta) | Later | Behind a flag. MVP surfaces the refusal to the user. |

---

## 2. Screens and navigation

### 2.1 Shell
- Bottom tab bar, always visible except in onboarding, camera capture, the full-screen celebration and the paywall. Tabs in order:
  1. **Today** `/`
  2. **Garden** `/garden`
  3. **Scan** `/scan` (centre, raised round button)
  4. **Moss** `/moss`
  5. **Profile** `/profile`
- The top bar on Today and Garden has a search icon that opens `/search`.
- First launch: if `settings.onboardingCompleted === false`, redirect to `/welcome`.
- A global toast host and a global celebration overlay (milestones) are mounted in `App`.
- Offline: an "Offline" banner shows when `navigator.onLine === false`. AI actions are disabled with the tooltip "Needs a connection". Local features keep working.

### 2.2 Route table

| Route | Screen |
|---|---|
| `/welcome` | Onboarding (steps via `?step=1..5`) |
| `/` | Today |
| `/garden` | Garden overview (all gardens) |
| `/garden/:gardenId` | Garden detail (same component, filtered) |
| `/garden/new`, `/garden/:gardenId/edit` | Garden form |
| `/plant/new` | Add/edit plant form (query `?scanId=` prefills from an identification, `?species=` prefills from search or wishlist) |
| `/plant/:plantId` | Plant detail (tabs via `?tab=care|journal|health|info`) |
| `/plant/:plantId/edit` | Plant form |
| `/plant/:plantId/journal/new` | New journal entry |
| `/scan` | Scan hub |
| `/scan/:mode` | Capture + result (`mode` ∈ `identify|diagnose|weed|water|toxicity`) |
| `/scan/light` | Light meter |
| `/scan/history` | Recent scans |
| `/demo` | See example (sick Monstera) |
| `/moss` | Moss chat (current thread) |
| `/moss/history` | Chat threads list |
| `/moss/:threadId` | Specific thread |
| `/search` | Global search |
| `/wishlist` | Wishlist |
| `/memories`, `/memories/:memoryId` | Garden Memories, memory detail + share card |
| `/premium` | Paywall (mock) |
| `/profile` | Profile hub |
| `/settings` | Settings |
| `*` | Not found → link home |

### 2.3 Screen inventory (contents and states)

Every data screen has 4 states: **loading** (skeletons, never spinners over 300 ms without a skeleton), **empty**, **error** (Moss "worried" + message + Retry), **ready**.

**Onboarding `/welcome`** (5 steps, progress dots, "Skip" on steps 2 to 5)
1. Welcome: Moss waves, tagline, language toggle EN/ES, "Get started" and "See an example" (→ `/demo`).
2. Goals (multi-select chips): `identify`, `keep_alive`, `diagnose`, `pet_safety`, `garden_outdoor`, `journal`. Experience: `beginner|some|expert`.
3. Location: "Use my location" (Geolocation API) or city search (`/api/geocode`), or "Skip". Explain that it is used for weather-aware care.
4. First garden: name (default "My home"), type picker (section 3 `GardenType`), "covered" toggle for balcony.
5. Reminders: reminder time (default 09:00), "Enable notifications" (requests permission), limitation note. Finish → set `onboardingCompleted=true` → `/`. Offer "Scan my first plant" (→ `/scan/identify`) and "Go to Today".

**Today `/`**
- Greeting by time of day + date + weather chip (icon, temp, rain probability). Tap opens a 7-day mini forecast sheet. No location: chip shows "Set location".
- Moss daily note card (from `/api/daily-note`, cached per day). Loading: skeleton. Error/offline: a local fallback note from `i18n:dailyNote.fallback.*` picked by weekday.
- "Today" task list: overdue + due today, grouped by garden. Each row shows plant thumb, plant name, task icon, adjustment reason chip (for example "Rain expected – postponed", "Heat – sooner"), and **Done** / **Skip** / **Snooze 1 day** (swipe or overflow menu). Done animates and updates immediately.
- "Coming up" (next 7 days, collapsed by day).
- Active treatments strip (plants with active TreatmentPlan + progress).
- Quick actions: Identify, Diagnose, Ask Moss.
- Empty (no plants): Moss + "Your garden is empty", buttons "Identify a plant", "Add manually", "See example".
- All done: Moss "celebrating" + "All caught up!" + streak count.

**Garden `/garden`, `/garden/:gardenId`**
- Horizontal garden chips: "All" + each garden (icon + name + plant count) + "+".
- Plant grid (2 columns): cover photo or placeholder illustration, nickname, species (italic), health badge (`thriving|ok|needs_attention|sick|recovering`), next task ("Water in 2 d").
- Sort: next task (default), name, recently added. Filter: needs attention.
- FAB "+" → sheet: "Identify with camera", "Add manually", "From wishlist".
- Garden detail header: name, type, covered flag, edit, light reading if saved, plant count.
- Empty garden: CTA to add plant. Empty "All": same as Today empty.

**Garden form**: name (required, 1 to 40), type, icon (emoji picker of 12 presets), covered (balcony/outdoor only), delete (confirm; plants must be moved or deleted, offer target garden).

**Plant form `/plant/new`, `/plant/:id/edit`**
- Species: prefilled from scan/search, or a typed name. If the species is typed and has no care profile, the "Generate care plan" button calls `/api/care-plan`. Submission without a profile uses `DEFAULT_CARE_PROFILE` (section 7.6).
- Nickname, garden, cover photo (camera/upload), pot type, pot size (cm), drainage, placement light band (or "Measure" → light meter returning value), near window, last watered (today / 1-3 d / 4-7 d / >1 wk / unknown), acquired date, notes.
- Save → create Plant + generate CareTasks (section 7) + Journal "added" entry + milestone checks.

**Plant detail `/plant/:id`**
- Hero photo (tap → gallery), nickname, species, garden chip, health badge, "Ask Moss about this plant" (opens chat with plant context prefilled).
- Tab **Care**: task list with next due, interval ("every 6 d, adjusted from 7"), reasons, Done/Skip/Snooze, "Edit schedule" (user override interval per task or pause). Care history list (last 20 CareLogs). Care profile summary (light, water, humidity, temp, soil, difficulty, tips).
- Tab **Journal**: reverse-chronological timeline of JournalEntries (photos, notes, health changes, diagnoses, care milestones). "Add entry" (photo(s), note, health, height cm). Empty: "Take a first growth photo".
- Tab **Health**: current health selector; active diagnosis card + treatment plan steps with checkmarks and progress; "Diagnose again" (→ `/scan/diagnose?plantId=`); past diagnoses; "Mark recovered" (→ health `recovering` → `thriving` after confirmation, milestone `plant_recovered`).
- Tab **Info**: toxicity summary (cats/dogs/children), light band needed vs measured, fun fact, alternatives seen at identification.
- Overflow: Move to garden, Add to Memories (chapter), Archive, Delete (confirm; deletes tasks, logs, journal, photos).

**Scan hub `/scan`**: 6 tiles with icon and one-line explainer: Identify, Diagnose, Weed or wildflower, Needs water?, Toxicity, Light meter. Remaining free quota shown under AI tiles ("2 of 3 left this week" / "Premium: unlimited"). Link "Recent scans" and "See example".

**Scan flow `/scan/:mode`** (shared component, mode-specific result)
- Capture: live camera (`getUserMedia({video:{facingMode:"environment"}})`) with shutter; "Upload photo" (file input `accept="image/*"`, also used by Playwright); identify/diagnose allow up to 3 photos (thumb strip, "Add angle"). Camera denied/unavailable → upload only, with a message.
- Mode hints: identify "Fill the frame with leaves/flower"; diagnose "Show the affected area up close"; water "Show the soil surface and the plant"; weed "Show leaves and flower"; toxicity "Photo of the plant (or type its name)" with a text field alternative.
- Optional context: diagnose/water have "Which plant?" picker (`plantId` from garden) to send species context and link results.
- Before request: quota check (section 8). Over quota → `/premium?reason=<feature>`.
- Analyzing: Moss "thinking" + rotating tips, cancel button (AbortController). Timeout 90 s client-side.
- Errors: `REFUSED` → "Moss can't help with this one" + retake; `VALIDATION_ERROR` → "Photo couldn't be read"; network → retry. Errors do **not** consume quota (increment only on 200).
- Every successful result is saved as a `ScanRecord`.
- **Identify result**: photo, top match (common name, scientific name, family), confidence meter with label (`status`: confident ≥ 0.75 / likely 0.5–0.75 → "Probably…" / uncertain < 0.5 → "Not sure – try another photo", top shown as "Possible match"); `needsAnotherPhoto` → photo tip banner; alternatives list (tap to swap the chosen species, which swaps careProfile only if the alternative was re-requested via `/api/care-plan`); care summary chips; toxicity mini-row; fun fact. Actions: **Add to garden** (→ plant form prefilled), **Add to wishlist**, **Scan again**. `not_plant` → friendly message + retake.
- **Diagnose result**: overall health banner; issues list (name, category icon, confidence %, severity), primary issue expanded with evidence and causes; uncertain (`status` uncertain) shows "Possible" wording + "Consider a second photo or a local nursery"; treatment plan steps (title, instructions, when); prevention tips; "when to seek an expert". Actions: **Add treatment to schedule** (requires plant: picker if not linked → creates Diagnosis + TreatmentPlan + CareTasks, sets plant health `sick`/`needs_attention`, journal entry) and **Save without plan**. Healthy result: Moss happy + prevention tips.
- **Weed result**: classification badge (Weed / Wildflower / Cultivated / Not sure), names, confidence, invasiveness, pollinator value, recommendation (keep/remove/monitor) + method, toxicity warning. Actions: Add to wishlist (wildflower/cultivated), Scan again.
- **Water result**: big verdict (Water now / Soon / Not yet / Overwatered / Can't tell), soil moisture, signs, recommendation, amount hint. If linked plant: **Update schedule** (now → water task due today; not_yet/soon → set due to `today + checkAgainInDays`; overwatered → postpone by `checkAgainInDays ?? 5` + add journal health note) and **Log watering** (if now).
- **Toxicity result**: overall risk badge; table per group (cats, dogs, horses, birds, small mammals, children, adults as returned) with risk, toxic parts, symptoms; "If ingested" box (always visible, red-bordered) + emergency contacts from `result.emergencyContacts`; skin contact note; safe alternatives (tap → search). Uncertain identification banner: "Treat as potentially toxic until confirmed".

**Light meter `/scan/light`** (no quota, no server)
- Live big readout: band name + estimated lux range + bar with 4 segments; source label ("Camera estimate" / "Light sensor").
- Instructions: "Point the back camera toward the window from where the plant's leaves are, at midday."
- Controls: Hold (freeze), Calibrate (slider 0.5–2.0 with explanation, saved in settings), "Save to plant" / "Save to garden" (picker).
- Suitability list: user's plants whose `careProfile.light` matches/mismatches this band.
- States: permission prompt, denied (explain + upload not possible → show manual band picker), unsupported.

**Demo `/demo`**: static, bundled sick Monstera (`web/src/demo/monstera.ts` + `web/public/demo/monstera-sick.jpg`: an original illustration/SVG rendered to JPEG, or a CC0 photo with attribution in `public/demo/CREDITS.txt`). Shows the identify result and diagnose result (yellowing + root rot early stage from overwatering, with treatment plan) exactly as the real screens do (same components), with a "Demo" ribbon. CTA "Add this example to my garden" (creates a demo plant with `source: "demo"`) and "Scan my own plant". No API calls, no quota.

**Moss chat `/moss`, `/moss/:threadId`, `/moss/history`**
- Header: Moss avatar + "Moss" + new-thread button + history button.
- Messages: user bubbles (optional photo), assistant bubbles rendering a small Markdown subset (bold, italic, lists, line breaks; no HTML, no links except `https:`).
- Streaming: assistant bubble grows with `delta` events, typing indicator before the first delta; "Stop" button aborts the fetch.
- **Proposal cards** (one per `proposal` event): "Log **watering** for **Fern 'Fernando'** on **today**?" + note, buttons **Confirm** / **Not now**. Confirm → validate `plantId` exists → `careEngine.logCare(...)` (source `chat`) → card shows "Logged ✓". Not now → "Dismissed". Proposal status persists on the message. Unknown plantId → card shows "Plant not found" disabled.
- Suggestion chips when thread is empty: "What needs care this week?", "Why are my leaves yellow?", "Is my garden pet-safe?", "I watered the ferns".
- Attach photo (one per message).
- Over chat quota → inline paywall card.
- Error event → inline error bubble with Retry (resends the last user message).
- History list: threads by `updatedAt` desc, title (first user message, 40 chars), delete thread (confirm).

**Search `/search`**: debounced input (400 ms, min 2 chars). Section "In your garden" (local: plants by nickname/species, journal text). Section "Explore" from `/api/search` (species / care tips / diseases with kind icon). Species item → sheet with actions "Add to wishlist", "Add to garden" (→ plant form `?species=`), "Check toxicity" (→ toxicity with typed name). Empty query: recent searches (localStorage, max 10). No results: Moss + "Nothing found".

**Wishlist `/wishlist`**: list (photo or placeholder, name, priority, note, care difficulty if known), add manually, swipe delete, "I got it!" → plant form prefilled + remove from wishlist. Empty: CTA search.

**Memories `/memories`**: grid of memory cards (milestones auto-created, chapters user-created), "New chapter" (title, text, pick photos from journal/plants, date). Detail: big card, **Share** → generate 1080×1350 PNG on canvas (cover photo, title, date, Moss badge, "Verdia" wordmark) → Web Share API with file if supported, else download. Empty: "Your first memory appears when you add a plant".

**Paywall `/premium`** (modal route): Moss + benefits (unlimited scans and chat, advanced weather care, memories export), plans: Weekly €4.99 / Yearly €29.99 ("€0.58/week", "Best value", **7-day free trial**). CTA "Start free trial". Visible notice: "Demo mode – no payment is taken". Links "Restore purchases" (toast "Nothing to restore in demo") and "Maybe later". `?reason=` shows a contextual header ("You've used your 3 free identifications this week").

**Profile `/profile`**: Moss avatar + plan badge; usage meters (identify, diagnose, quick scans, chat today) with reset date; links: Wishlist, Memories, Scan history, Settings, Premium, "See example", About. Stats: plants, gardens, care streak, total care logs.

**Settings `/settings`**: language (en/es, instant switch), units (metric/imperial, display only; storage is metric), location (change/clear), hemisphere (auto/north/south), reminder time, notifications toggle (+ test notification), theme, light calibration reset, **Export data** (JSON with photos as base64), **Import data** (replace, confirm), **Delete all data** (type "DELETE"), premium demo state toggle ("Cancel demo subscription"), server mode indicator from `/api/health` ("AI: live / demo responses").

---

## 3. Data model (web, `web/src/domain/types.ts`)

All IDs: `crypto.randomUUID()`. Timestamps: ISO 8601 UTC strings (`at`, `createdAt`). Calendar dates: local `"YYYY-MM-DD"` strings (`LocalDate`). Lengths: cm. Temps: °C. Storage is always metric.

```ts
export type ID = string;
export type ISODateTime = string;           // "2026-11-30T09:12:00.000Z"
export type LocalDate = string;             // "2026-11-30" in the user's timezone
export type Locale = "en" | "es";

// ---------- Shared enums ----------
export type LightBand = "low" | "medium" | "bright_indirect" | "direct";
export type CareType = "water" | "fertilize" | "mist" | "prune" | "rotate" | "repot" | "treatment";
export type HealthStatus = "thriving" | "ok" | "needs_attention" | "sick" | "recovering";
export type GardenType = "indoor_room" | "office" | "greenhouse" | "balcony" | "outdoor_garden";
export type PotType = "plastic" | "terracotta" | "ceramic_glazed" | "self_watering" | "fabric" | "in_ground" | "hanging_basket";
export type ToxLevel = "non_toxic" | "mild" | "moderate" | "severe" | "unknown";
export type ScanMode = "identify" | "diagnose" | "weed" | "water" | "toxicity";

// ---------- Care profile (from /api/identify or /api/care-plan; identical to JSON schema 5.1) ----------
export interface CareProfile {
  light: LightBand;
  lightLuxMin: number;
  lightLuxMax: number;
  waterIntervalDays: number;            // typical, spring/summer, indoor, plastic pot
  waterNotes: string;
  fertilizeIntervalDays: number | null; // null = does not need routine feeding
  mistIntervalDays: number | null;      // null = do not mist
  pruneIntervalDays: number | null;
  rotateIntervalDays: number | null;
  repotIntervalMonths: number | null;
  winterWaterMultiplier: number;        // e.g. 1.5 = water 50% less often in winter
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

// ---------- Garden ----------
export interface Garden {
  id: ID;
  name: string;
  type: GardenType;
  icon: string;                 // emoji
  covered: boolean;             // balcony/outdoor with roof: no rain effect
  lightBand: LightBand | null;  // last light-meter reading saved to garden
  sortOrder: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

// ---------- Plant ----------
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
  scanId: ID | null;            // ScanRecord that created it
  acquiredAt: LocalDate | null;
  notes: string;
  funFact: string | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  archivedAt: ISODateTime | null;
}

// ---------- Photos (blobs) ----------
export interface Photo {
  id: ID;
  plantId: ID | null;
  blob: Blob;                   // JPEG ≤1568px
  thumb: Blob;                  // JPEG ≤320px
  width: number;
  height: number;
  takenAt: ISODateTime;
}

// ---------- Care ----------
export interface CareAdjustment {
  factor: "season" | "pot_type" | "pot_size" | "light" | "heat" | "humidity" | "rain" | "dormancy" | "user_override" | "water_check";
  multiplier: number | null;    // interval multiplier applied (null for shifts)
  shiftDays: number | null;     // due-date shift applied (null for multipliers)
  reasonKey: string;            // i18n key, e.g. "care.reason.rainForecast"
}

export interface CareTask {
  id: ID;
  plantId: ID;
  type: CareType;
  origin: "schedule" | "treatment" | "manual";
  baseIntervalDays: number | null;      // from care profile (null for one-off)
  userIntervalDays: number | null;      // user override; replaces base when set
  intervalDays: number | null;          // current adjusted interval (engine output)
  nextDue: LocalDate;
  lastDoneAt: ISODateTime | null;
  status: "active" | "paused" | "completed";
  pausedReason: "dormancy" | "user" | null;
  adjustments: CareAdjustment[];        // last engine run, for UI explanation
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
  forDate: LocalDate;           // date the care refers to (chat may log "yesterday")
  note: string | null;
  source: "user" | "chat" | "water_check" | "treatment";
  photoId: ID | null;
}

// ---------- Journal ----------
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

// ---------- Diagnosis & treatment ----------
export interface Diagnosis {
  id: ID;
  plantId: ID | null;
  scanId: ID;
  photoIds: ID[];
  result: DiagnoseResult;               // API type, section 4.4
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
  title: string;                        // primary issue name
  summary: string;
  steps: TreatmentStep[];
  prevention: string[];
  startedOn: LocalDate;
  status: "active" | "completed" | "abandoned";
  completedAt: ISODateTime | null;
}

// ---------- Scans ----------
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

// ---------- Chat ----------
export interface ChatThread {
  id: ID;
  title: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface CareLogProposal {
  toolUseId: string;
  input: ProposeCareLogInput;           // API type, section 4.8
  status: "pending" | "confirmed" | "declined";
  careLogId: ID | null;
  resolvedAt: ISODateTime | null;
}

export interface ChatMessage {
  id: ID;
  threadId: ID;
  role: "user" | "assistant";
  text: string;
  photoId: ID | null;                   // user messages only
  createdAt: ISODateTime;
  status: "complete" | "streaming" | "error" | "refused" | "aborted";
  apiContent: unknown[] | null;         // assistant only: opaque Anthropic content blocks from `done` event, replayed verbatim
  proposals: CareLogProposal[];         // assistant only
}

// ---------- Wishlist ----------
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

// ---------- Memories ----------
export type MilestoneKey =
  | "first_plant" | "plants_5" | "plants_10" | "plants_25"
  | "first_identification" | "first_diagnosis" | "first_garden_extra"
  | "streak_7" | "streak_30" | "care_logs_50" | "care_logs_200"
  | "plant_recovered" | "plant_anniversary_1m" | "plant_anniversary_1y"
  | "first_journal_photo" | "first_chat";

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

// ---------- Settings (localStorage key "verdia.settings") ----------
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
  reminderTime: string;                 // "HH:MM" 24h
  notificationsEnabled: boolean;
  lastNotifiedDate: LocalDate | null;
  lightCalibration: number;             // 0.5–2.0, default 1
  premium: PremiumState;
}

// ---------- Usage / quota (localStorage key "verdia.usage") ----------
export type QuotaFeature = "identify" | "diagnose" | "quickScan" | "chat";
export interface Usage {
  version: 1;
  weekStart: LocalDate;                 // Monday of current ISO week (local)
  identify: number;
  diagnose: number;
  quickScan: number;                    // weed + water + toxicity
  dayStart: LocalDate;
  chat: number;                         // user messages sent today
}

// ---------- Cached server data (IDB store "meta") ----------
export interface MetaRecords {
  weather: { lat: number; lon: number; data: WeatherResult; fetchedAt: ISODateTime };
  dailyNote: { date: LocalDate; locale: Locale; data: DailyNoteResult };
  milestones: Partial<Record<MilestoneKey, ISODateTime>>;
  lastEngineRun: LocalDate;
  recentSearches: string[];
}
```

API result types (`IdentifyResult`, …) are defined in section 4. The web duplicates them verbatim in `web/src/api/types.ts` (and `domain/types.ts` imports them from there).

### 3.1 IndexedDB layout (`web/src/db/schema.ts`)
DB name `verdia`, version `1`. Use `idb`'s `openDB` with a typed `DBSchema`.

| Store | keyPath | Indexes |
|---|---|---|
| `gardens` | `id` | `by-sort` (`sortOrder`) |
| `plants` | `id` | `by-garden` (`gardenId`), `by-created` (`createdAt`) |
| `photos` | `id` | `by-plant` (`plantId`) |
| `careTasks` | `id` | `by-plant` (`plantId`), `by-due` (`nextDue`) |
| `careLogs` | `id` | `by-plant` (`plantId`), `by-at` (`at`) |
| `journal` | `id` | `by-plant` (`plantId`), `by-date` (`date`) |
| `diagnoses` | `id` | `by-plant` (`plantId`) |
| `treatmentPlans` | `id` | `by-plant` (`plantId`) |
| `scans` | `id` | `by-created` (`createdAt`) |
| `chatThreads` | `id` | `by-updated` (`updatedAt`) |
| `chatMessages` | `id` | `by-thread` (`threadId`), `by-thread-created` (`[threadId, createdAt]`) |
| `wishlist` | `id` | `by-added` (`addedAt`) |
| `memories` | `id` | `by-date` (`date`) |
| `meta` | (out-of-line key: `keyof MetaRecords`) | – |

Deleting a plant cascades in one transaction: tasks, logs, journal, photos, diagnoses, treatment plans (scans keep but `plantId=null`).

---

## 4. HTTP API contract

Base path `/api`. JSON in/out (`Content-Type: application/json`), except `/api/chat` which responds `text/event-stream`. Body limit: `express.json({ limit: "12mb" })`.

### 4.1 Common request pieces (zod, in `server/src/schemas/requests.ts`)

```ts
const Locale = z.enum(["en", "es"]).default("en");
const ImageInput = z.object({
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  data: z.string().min(100).max(7_000_000)       // base64 without "data:" prefix
    .regex(/^[A-Za-z0-9+/=]+$/),
});
const Images = z.array(ImageInput).min(1).max(3);
const PlantContext = z.object({
  scientificName: z.string().max(120).nullable(),
  commonName: z.string().max(120),
}).nullable().default(null);
```

### 4.2 Common response envelope and errors
Success (all JSON endpoints except `/api/health`):
```json
{ "result": { "...": "endpoint-specific" }, "meta": { "mock": false, "model": "claude-opus-5-5", "latencyMs": 2310 } }
```
For `/api/weather` and `/api/geocode`, `meta.model` is `null`.

Error (every endpoint, every status ≥ 400):
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human-readable English message", "details": null } }
```

| HTTP | code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | zod failure; `details` = `zodError.flatten()` |
| 413 | `PAYLOAD_TOO_LARGE` | body > 12 MB |
| 404 | `NOT_FOUND` | unknown `/api/*` route |
| 422 | `REFUSED` | `stop_reason === "refusal"`; `details` = `{ category: string \| null }` |
| 429 | `RATE_LIMITED` | local per-IP limiter (60 AI requests / 5 min) or Anthropic 429 |
| 502 | `UPSTREAM_ERROR` | Anthropic API error, Open-Meteo error |
| 502 | `UPSTREAM_INVALID` | model output failed JSON.parse/zod, or `stop_reason === "max_tokens"` |
| 504 | `UPSTREAM_TIMEOUT` | Anthropic timeout (SDK timeout 120 s for vision calls) / Open-Meteo timeout (8 s) |
| 500 | `CONFIG_ERROR` | Anthropic 401/403 (bad key) |
| 500 | `INTERNAL` | anything else |

Mock-only test hook: in MOCK mode the header `x-verdia-mock-scenario` with one of `refusal | upstream_error | invalid | uncertain | not_plant | healthy` forces that scenario (ignored in live mode). Mock latency: `MOCK_LATENCY_MS` (default 600; tests set 0).

### 4.3 `GET /api/health`
Response 200 (no envelope):
```json
{ "status": "ok", "mode": "mock", "model": "claude-opus-5-5", "weather": "live", "version": "0.1.0", "time": "2026-11-30T09:00:00.000Z" }
```
`mode`: `"live"` iff key present and `MOCK !== "1"`. `weather`: `"mock"` iff `MOCK_WEATHER=1` or `NODE_ENV=test`.

### 4.4 `POST /api/identify`
Request:
```ts
z.object({
  images: Images,
  locale: Locale,
  context: z.object({
    lat: z.number().min(-90).max(90).nullable(),
    lon: z.number().min(-180).max(180).nullable(),
    gardenType: z.enum(["indoor_room","office","greenhouse","balcony","outdoor_garden"]).nullable(),
  }).nullable().default(null),
})
```
Response `result: IdentifyResult`:
```ts
export interface IdentifyResult {
  status: "confident" | "likely" | "uncertain" | "not_plant";   // computed by server (6.0)
  isPlant: boolean;
  imageQuality: "good" | "blurry" | "too_dark" | "too_far" | "multiple_plants" | "partial";
  top: {
    scientificName: string;
    commonNames: string[];         // localized, most common first, 1–3
    family: string;
    confidence: number;            // 0..1, clamped by server
    reasoning: string;             // 1–2 sentences: visible features used
  } | null;                        // null iff isPlant=false
  alternatives: Array<{
    scientificName: string;
    commonName: string;
    confidence: number;
    distinguishingFeature: string; // how to tell it apart from top
  }>;                              // 0–3, sorted desc by server
  careProfile: CareProfile | null; // for top; null iff isPlant=false
  toxicity: ToxicitySummary | null;
  funFact: string | null;
  needsAnotherPhoto: boolean;      // server forces true when status = uncertain
  photoTip: string | null;
}
```

### 4.5 `POST /api/diagnose`
Request:
```ts
z.object({
  images: Images,
  locale: Locale,
  plant: PlantContext,                         // known species if linked to a plant
  symptomsNote: z.string().max(500).nullable().default(null),
  gardenType: z.enum([...GardenType]).nullable().default(null),
})
```
Response `result: DiagnoseResult`:
```ts
export interface DiagnoseResult {
  status: "confident" | "likely" | "uncertain" | "healthy" | "not_plant";  // server-computed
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
  }>;                                          // sorted desc by confidence by server, max 4
  primaryIssueIndex: number | null;            // index into issues (server re-maps after sort; null if none)
  treatmentPlan: {
    summary: string;
    steps: Array<{
      order: number;                           // 1-based, server renumbers
      title: string;
      instructions: string;
      dayOffset: number;                       // days from start (0 = today), clamped 0..90
      repeatEveryDays: number | null;          // clamped 1..60
      occurrences: number;                     // clamped 1..12
      careType: "treatment" | "water" | "prune" | "repot" | "mist" | "fertilize" | "rotate";
    }>;                                        // 1–8
    prevention: string[];
    recoveryWeeks: number | null;
    whenToSeekExpert: string;
  } | null;                                    // null when healthy or not a plant
  needsAnotherPhoto: boolean;
  photoTip: string | null;
}
```

### 4.6 `POST /api/weed`
Request: `{ images: Images (max 2), locale, lat: number|null = null, lon: number|null = null }`.
Response `result: WeedResult`:
```ts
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
  usefulness: string | null;          // edible/medicinal/ecological note, with caution
  toxicityWarning: string | null;
  regionNote: string | null;          // "Invasive in much of Europe" etc.
  reasoning: string;
}
```

### 4.7 `POST /api/water-check`
Request:
```ts
z.object({
  images: Images.max(2),
  locale: Locale,
  plant: PlantContext,
  potType: z.enum([...PotType]).nullable().default(null),
  lastWateredDaysAgo: z.number().int().min(0).max(365).nullable().default(null),
  waterIntervalDays: z.number().int().min(1).max(120).nullable().default(null),
})
```
Response `result: WaterCheckResult`:
```ts
export interface WaterCheckResult {
  status: "confident" | "likely" | "uncertain";
  visibleSubject: "soil" | "plant" | "both" | "unclear";
  needsWater: "now" | "soon" | "not_yet" | "overwatered" | "unclear";
  confidence: number;
  soilMoisture: "dry" | "slightly_moist" | "moist" | "wet" | "unknown";
  signs: string[];
  recommendation: string;
  waterAmountHint: string | null;
  checkAgainInDays: number | null;    // clamped 1..21
  overwateringWarning: string | null;
}
```

### 4.8 `POST /api/toxicity`
Request (at least one of `images` / `speciesName`, enforced with `.refine`):
```ts
z.object({
  images: Images.max(2).nullable().default(null),
  speciesName: z.string().min(2).max(120).nullable().default(null),
  locale: Locale,
})
```
Response `result: ToxicityResult`:
```ts
export interface ToxicityResult {
  status: "confident" | "likely" | "uncertain" | "not_plant";
  identifiedPlant: { scientificName: string; commonName: string; confidence: number } | null;
  isPlant: boolean;
  overallRisk: ToxLevel;               // server: if status=uncertain and model said non_toxic → "unknown"
  groups: Array<{
    group: "cats" | "dogs" | "horses" | "birds" | "small_mammals" | "children" | "adults";
    risk: ToxLevel;
    toxicParts: string[];
    toxicCompounds: string[];
    symptoms: string[];
  }>;                                  // always includes cats, dogs, children (server fills "unknown" if missing)
  ifIngested: string;                  // always mentions vet / doctor / poison control
  skinContact: string | null;
  safeAlternatives: string[];
  emergencyContacts: Array<{ label: string; phone: string; for: "pets" | "people" }>;  // server-added by locale (6.5)
  disclaimer: string;                  // server-added, localized
}
```

### 4.9 `POST /api/care-plan`
Request: `{ speciesName: z.string().min(2).max(120), locale }`.
Response `result: CarePlanResult`:
```ts
export interface CarePlanResult {
  matched: boolean;                    // false if the name isn't a recognizable plant
  scientificName: string | null;
  commonName: string;
  careProfile: CareProfile | null;     // null iff matched=false
  toxicity: ToxicitySummary | null;
  summary: string;                     // 2–3 sentence overview
}
```

### 4.10 `POST /api/chat` (SSE)
Request:
```ts
const ChatTurn = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    text: z.string().max(4000),
    image: ImageInput.nullable().default(null),       // only honoured on the LAST user turn; older images dropped by client
    toolResults: z.array(z.object({
      toolUseId: z.string(),
      status: z.enum(["confirmed", "declined", "pending"]),
    })).default([]),                                  // answers proposals of the PREVIOUS assistant turn
  }),
  z.object({
    role: z.literal("assistant"),
    text: z.string().max(20000),
    apiContent: z.array(z.unknown()).nullable(),      // verbatim from `done` event; null → server uses [{type:"text",text}]
  }),
]);
z.object({
  messages: z.array(ChatTurn).min(1).max(40),          // last must be role "user"; client trims oldest pairs
  gardenSummary: GardenSummary,
  locale: Locale,
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().max(64),
})
```
`GardenSummary` (built client-side by `domain/gardenSummary.ts`, capped at 60 plants, 8 KB JSON):
```ts
export interface GardenSummary {
  userName: string | null;
  location: string | null;                     // label only, no coordinates
  weatherToday: { tMaxC: number; tMinC: number; precipMm: number; description: string } | null;
  gardens: Array<{ id: string; name: string; type: GardenType; plantCount: number }>;
  plants: Array<{
    id: string; nickname: string; commonName: string; scientificName: string | null;
    gardenId: string; health: HealthStatus;
    lastWatered: LocalDate | null;
    dueTasks: Array<{ type: CareType; nextDue: LocalDate }>;   // next 7 days + overdue
    activeIssue: string | null;
  }>;
  premium: boolean;
}
```

**Building the Anthropic messages (server)**: map each turn in order:
- assistant turn → `{ role: "assistant", content: apiContent ?? [{type:"text", text}] }`. Pass `apiContent` back **unchanged**. It may contain thinking blocks, which must not be edited or reordered.
- user turn → `{ role: "user", content: [ ...toolResults.map(r => ({ type: "tool_result", tool_use_id: r.toolUseId, content: TOOL_RESULT_TEXT[r.status] })), ...(image ? [imageBlock] : []), { type: "text", text } ] }`. Every `tool_use` in the preceding assistant `apiContent` must have exactly one `tool_result`. The server validates this and, for a missing one, adds a `pending` result itself.
- `TOOL_RESULT_TEXT`: confirmed → `"The user confirmed. The care log was saved in the app."`; declined → `"The user declined. Nothing was logged."`; pending → `"The user has not confirmed yet. Do not treat this as logged."`.
- Trimming rule (client): drop whole turns from the start until the count is ≤ 40 **and** the first turn is a user turn with empty `toolResults`.

Anthropic call:
```ts
const stream = client.messages.stream({
  model: "claude-opus-5-5",
  max_tokens: 4096,
  system: [{ type: "text", text: MOSS_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
           { type: "text", text: renderGardenContext(gardenSummary, today, timezone, locale) }],
  messages,
  tools: [PROPOSE_CARE_LOG_TOOL],     // strict: true, see 5.9
  tool_choice: { type: "auto" },      // forced tool_choice (any/tool) returns 400 on this model
  output_config: { effort: "low" },
});
```

Response: `200`, headers `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`. Validation errors before streaming starts → normal JSON error (400). Once streaming has started, errors are sent as an `error` event, and every stream ends with exactly one `done` **or** `error` event.

SSE event types (`event: <name>\ndata: <JSON>\n\n`):

| event | data | Notes |
|---|---|---|
| `start` | `{ "messageId": "uuid", "mock": false }` | first event |
| `delta` | `{ "text": "partial text" }` | from `text` deltas; never thinking content |
| `proposal` | `{ "toolUseId": "toolu_…", "input": ProposeCareLogInput }` | emitted on `contentBlock` completion for each `propose_care_log` tool_use, after server-side zod validation of the input (invalid → skipped + logged) |
| `done` | `{ "stopReason": "end_turn" \| "tool_use" \| "max_tokens", "text": "full text", "apiContent": [ …final message content blocks… ] }` | client stores `apiContent` in `ChatMessage.apiContent` |
| `error` | `{ "code": "REFUSED" \| "UPSTREAM_ERROR" \| "UPSTREAM_TIMEOUT" \| "RATE_LIMITED" \| "INTERNAL", "message": "…" }` | terminal |

A comment line `: ping` is sent every 15 s. If the client disconnects (`req.on("close")`), the server aborts the stream with `stream.abort()`. On `refusal`, send `error` with code `REFUSED`; no `done` follows.

The server does **not** loop on `tool_use`. The turn ends, and the result is sent with the next user message (`toolResults`).

```ts
export interface ProposeCareLogInput {
  plantId: string;                 // must be one of gardenSummary.plants[].id (client re-checks)
  careType: "water" | "fertilize" | "mist" | "prune" | "rotate" | "repot" | "treatment";
  date: string;                    // "YYYY-MM-DD", ≤ today, ≥ today-14
  note: string | null;
  summary: string;                 // short, user-facing, localized: "Watered Fernando today"
}
```

### 4.11 `GET /api/daily-note`
Query (zod-coerced): `locale` (en|es), `date` (YYYY-MM-DD), `due` (int ≥0, tasks due today), `overdue` (int ≥0), `plants` (comma-separated nicknames, ≤10, each ≤40 chars, optional), `weather` (`sunny|cloudy|rain|snow|storm|unknown`, default unknown), `tMax` (number, optional), `streak` (int ≥0, default 0), `sick` (int ≥0, default 0).
Response `result: DailyNoteResult`:
```ts
export interface DailyNoteResult {
  note: string;                     // ≤ 280 chars, Moss voice
  mood: "happy" | "thinking" | "worried" | "celebrating";
  tip: string | null;               // one seasonal tip
}
```
Server cache: in-memory LRU (500 entries) keyed by the full normalized query, TTL 12 h.

### 4.12 `GET /api/weather`
Query: `lat` (−90..90), `lon` (−180..180), both required, coerced numbers.
Server calls (8 s timeout, cache 30 min keyed by lat/lon rounded to 2 decimals):
`https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,relative_humidity_2m_mean,uv_index_max,weather_code&timezone=auto&forecast_days=7`
Response `result: WeatherResult`:
```ts
export type WeatherKind = "sunny" | "cloudy" | "fog" | "rain" | "snow" | "storm" | "unknown";
export interface WeatherResult {
  timezone: string;
  current: { tempC: number; humidity: number; precipMm: number; kind: WeatherKind; isDay: boolean };
  daily: Array<{
    date: string;                   // YYYY-MM-DD (location timezone)
    tMaxC: number; tMinC: number;
    precipMm: number;
    precipProb: number | null;      // 0..100
    humidityMean: number | null;    // 0..100
    uvMax: number | null;
    kind: WeatherKind;
  }>;                               // 7 entries
  fetchedAt: string;                // ISO
}
```
WMO code → kind: 0–1 sunny; 2–3 cloudy; 45, 48 fog; 51–67 and 80–82 rain; 71–77 and 85–86 snow; 95–99 storm; else unknown.
Mock weather (`MOCK_WEATHER=1` or `NODE_ENV=test`): fixture with day 0 sunny 24 °C, day 1 rain 8 mm, day 2 hot 33 °C, humidity 35%.

### 4.13 `GET /api/geocode`
Query `q` (2..80 chars), `locale`. Server calls `https://geocoding-api.open-meteo.com/v1/search?name=<q>&count=5&language=<locale>&format=json`.
`result: { places: Array<{ label: string; lat: number; lon: number; country: string | null }> }` (`label` = "name, admin1, country"). Mock: Madrid, London.

### 4.14 `GET /api/search`
Query: `q` (2..100 chars), `locale`. Effort `low`, structured.
`result: SearchResult`:
```ts
export interface SearchResult {
  query: string;
  items: Array<{
    kind: "species" | "care_tip" | "disease";
    title: string;
    subtitle: string;
    scientificName: string | null;   // species; disease host or null
    summary: string;                 // 1–3 sentences
    tags: string[];                  // ≤ 4, e.g. "pet-safe", "low light"
  }>;                                // 0–8
}
```
Server cache: LRU 500 entries, TTL 24 h, key `locale|q.toLowerCase().trim()`.

---

## 5. Structured-output JSON schemas

These live in `server/src/schemas/outputs.ts` as `const` objects (one export per schema), each paired with a zod schema used to validate the parsed model output. Rules (they apply to every schema):
- Every object has `"additionalProperties": false` and `"required"` lists **all** of its properties.
- Nullable fields use type arrays (`["string","null"]`) or `anyOf: [{…}, {"type":"null"}]` for nullable objects.
- **No** `minimum`/`maximum`/`minLength`/`maxLength`/`pattern`/`format`. Numeric constraints are unsupported in structured outputs. Clamp and validate in post-processing (6.0) instead.
- Enums are plain string enums. A nullable enum is not used; there is a sentinel value (`"unknown"`, `"uncertain"`) instead.
- `CARE_PROFILE` and `TOX_SUMMARY` are JS objects inlined by spread into the other schemas, not `$ref`.

### 5.1 `CARE_PROFILE`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["light","lightLuxMin","lightLuxMax","waterIntervalDays","waterNotes","fertilizeIntervalDays","mistIntervalDays","pruneIntervalDays","rotateIntervalDays","repotIntervalMonths","winterWaterMultiplier","fertilizeInWinter","humidity","tempMinC","tempMaxC","soil","difficulty","growthRate","tips"],
  "properties": {
    "light": { "type": "string", "enum": ["low","medium","bright_indirect","direct"] },
    "lightLuxMin": { "type": "integer" },
    "lightLuxMax": { "type": "integer" },
    "waterIntervalDays": { "type": "integer" },
    "waterNotes": { "type": "string" },
    "fertilizeIntervalDays": { "type": ["integer","null"] },
    "mistIntervalDays": { "type": ["integer","null"] },
    "pruneIntervalDays": { "type": ["integer","null"] },
    "rotateIntervalDays": { "type": ["integer","null"] },
    "repotIntervalMonths": { "type": ["integer","null"] },
    "winterWaterMultiplier": { "type": "number" },
    "fertilizeInWinter": { "type": "boolean" },
    "humidity": { "type": "string", "enum": ["low","medium","high"] },
    "tempMinC": { "type": "number" },
    "tempMaxC": { "type": "number" },
    "soil": { "type": "string" },
    "difficulty": { "type": "string", "enum": ["easy","moderate","hard"] },
    "growthRate": { "type": "string", "enum": ["slow","medium","fast"] },
    "tips": { "type": "array", "items": { "type": "string" } }
  }
}
```
Post-clamp: waterIntervalDays 1..60; fertilize 7..180; mist 1..14; prune 14..365; rotate 7..60; repotMonths 6..60; winterWaterMultiplier 1.0..3.0; lux min/max 50..100000 with min ≤ max; tips ≤ 5.

### 5.2 `TOX_SUMMARY`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["cats","dogs","children","note"],
  "properties": {
    "cats": { "type": "string", "enum": ["non_toxic","mild","moderate","severe","unknown"] },
    "dogs": { "type": "string", "enum": ["non_toxic","mild","moderate","severe","unknown"] },
    "children": { "type": "string", "enum": ["non_toxic","mild","moderate","severe","unknown"] },
    "note": { "type": "string" }
  }
}
```

### 5.3 `IDENTIFY_OUTPUT`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["isPlant","imageQuality","top","alternatives","careProfile","toxicity","funFact","needsAnotherPhoto","photoTip"],
  "properties": {
    "isPlant": { "type": "boolean" },
    "imageQuality": { "type": "string", "enum": ["good","blurry","too_dark","too_far","multiple_plants","partial"] },
    "top": {
      "anyOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["scientificName","commonNames","family","confidence","reasoning"],
          "properties": {
            "scientificName": { "type": "string" },
            "commonNames": { "type": "array", "items": { "type": "string" } },
            "family": { "type": "string" },
            "confidence": { "type": "number" },
            "reasoning": { "type": "string" }
          }
        },
        { "type": "null" }
      ]
    },
    "alternatives": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["scientificName","commonName","confidence","distinguishingFeature"],
        "properties": {
          "scientificName": { "type": "string" },
          "commonName": { "type": "string" },
          "confidence": { "type": "number" },
          "distinguishingFeature": { "type": "string" }
        }
      }
    },
    "careProfile": { "anyOf": [ "<<CARE_PROFILE>>", { "type": "null" } ] },
    "toxicity": { "anyOf": [ "<<TOX_SUMMARY>>", { "type": "null" } ] },
    "funFact": { "type": ["string","null"] },
    "needsAnotherPhoto": { "type": "boolean" },
    "photoTip": { "type": ["string","null"] }
  }
}
```
(`"<<CARE_PROFILE>>"` means the 5.1 object is inlined here in code.)

### 5.4 `DIAGNOSE_OUTPUT`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["isPlant","plantGuess","overallHealth","issues","primaryIssueIndex","treatmentPlan","needsAnotherPhoto","photoTip"],
  "properties": {
    "isPlant": { "type": "boolean" },
    "plantGuess": {
      "anyOf": [
        { "type": "object", "additionalProperties": false, "required": ["scientificName","commonName"],
          "properties": { "scientificName": { "type": "string" }, "commonName": { "type": "string" } } },
        { "type": "null" }
      ]
    },
    "overallHealth": { "type": "string", "enum": ["healthy","minor_issues","sick","critical"] },
    "issues": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["name","category","confidence","severity","evidence","causes"],
        "properties": {
          "name": { "type": "string" },
          "category": { "type": "string", "enum": ["fungal","bacterial","viral","pest","nutrient","watering","light","temperature","physical","other"] },
          "confidence": { "type": "number" },
          "severity": { "type": "string", "enum": ["low","medium","high"] },
          "evidence": { "type": "string" },
          "causes": { "type": "array", "items": { "type": "string" } }
        }
      }
    },
    "primaryIssueIndex": { "type": ["integer","null"] },
    "treatmentPlan": {
      "anyOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["summary","steps","prevention","recoveryWeeks","whenToSeekExpert"],
          "properties": {
            "summary": { "type": "string" },
            "steps": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": ["order","title","instructions","dayOffset","repeatEveryDays","occurrences","careType"],
                "properties": {
                  "order": { "type": "integer" },
                  "title": { "type": "string" },
                  "instructions": { "type": "string" },
                  "dayOffset": { "type": "integer" },
                  "repeatEveryDays": { "type": ["integer","null"] },
                  "occurrences": { "type": "integer" },
                  "careType": { "type": "string", "enum": ["treatment","water","prune","repot","mist","fertilize","rotate"] }
                }
              }
            },
            "prevention": { "type": "array", "items": { "type": "string" } },
            "recoveryWeeks": { "type": ["integer","null"] },
            "whenToSeekExpert": { "type": "string" }
          }
        },
        { "type": "null" }
      ]
    },
    "needsAnotherPhoto": { "type": "boolean" },
    "photoTip": { "type": ["string","null"] }
  }
}
```

### 5.5 `WEED_OUTPUT`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["isPlant","classification","scientificName","commonName","confidence","invasiveness","pollinatorValue","recommendation","removalMethod","usefulness","toxicityWarning","regionNote","reasoning"],
  "properties": {
    "isPlant": { "type": "boolean" },
    "classification": { "type": "string", "enum": ["weed","wildflower","cultivated","uncertain"] },
    "scientificName": { "type": ["string","null"] },
    "commonName": { "type": ["string","null"] },
    "confidence": { "type": "number" },
    "invasiveness": { "type": "string", "enum": ["none","low","medium","high","unknown"] },
    "pollinatorValue": { "type": "string", "enum": ["none","low","medium","high","unknown"] },
    "recommendation": { "type": "string", "enum": ["keep","remove","monitor"] },
    "removalMethod": { "type": ["string","null"] },
    "usefulness": { "type": ["string","null"] },
    "toxicityWarning": { "type": ["string","null"] },
    "regionNote": { "type": ["string","null"] },
    "reasoning": { "type": "string" }
  }
}
```

### 5.6 `WATER_CHECK_OUTPUT`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["visibleSubject","needsWater","confidence","soilMoisture","signs","recommendation","waterAmountHint","checkAgainInDays","overwateringWarning"],
  "properties": {
    "visibleSubject": { "type": "string", "enum": ["soil","plant","both","unclear"] },
    "needsWater": { "type": "string", "enum": ["now","soon","not_yet","overwatered","unclear"] },
    "confidence": { "type": "number" },
    "soilMoisture": { "type": "string", "enum": ["dry","slightly_moist","moist","wet","unknown"] },
    "signs": { "type": "array", "items": { "type": "string" } },
    "recommendation": { "type": "string" },
    "waterAmountHint": { "type": ["string","null"] },
    "checkAgainInDays": { "type": ["integer","null"] },
    "overwateringWarning": { "type": ["string","null"] }
  }
}
```

### 5.7 `TOXICITY_OUTPUT`
(`emergencyContacts`, `disclaimer`, `status` are added by the server, not the model.)
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["identifiedPlant","isPlant","overallRisk","groups","ifIngested","skinContact","safeAlternatives"],
  "properties": {
    "identifiedPlant": {
      "anyOf": [
        { "type": "object", "additionalProperties": false, "required": ["scientificName","commonName","confidence"],
          "properties": { "scientificName": { "type": "string" }, "commonName": { "type": "string" }, "confidence": { "type": "number" } } },
        { "type": "null" }
      ]
    },
    "isPlant": { "type": "boolean" },
    "overallRisk": { "type": "string", "enum": ["non_toxic","mild","moderate","severe","unknown"] },
    "groups": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["group","risk","toxicParts","toxicCompounds","symptoms"],
        "properties": {
          "group": { "type": "string", "enum": ["cats","dogs","horses","birds","small_mammals","children","adults"] },
          "risk": { "type": "string", "enum": ["non_toxic","mild","moderate","severe","unknown"] },
          "toxicParts": { "type": "array", "items": { "type": "string" } },
          "toxicCompounds": { "type": "array", "items": { "type": "string" } },
          "symptoms": { "type": "array", "items": { "type": "string" } }
        }
      }
    },
    "ifIngested": { "type": "string" },
    "skinContact": { "type": ["string","null"] },
    "safeAlternatives": { "type": "array", "items": { "type": "string" } }
  }
}
```

### 5.8 `CARE_PLAN_OUTPUT`, `SEARCH_OUTPUT`, `DAILY_NOTE_OUTPUT`
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["matched","scientificName","commonName","careProfile","toxicity","summary"],
  "properties": {
    "matched": { "type": "boolean" },
    "scientificName": { "type": ["string","null"] },
    "commonName": { "type": "string" },
    "careProfile": { "anyOf": [ "<<CARE_PROFILE>>", { "type": "null" } ] },
    "toxicity": { "anyOf": [ "<<TOX_SUMMARY>>", { "type": "null" } ] },
    "summary": { "type": "string" }
  }
}
```
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["items"],
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["kind","title","subtitle","scientificName","summary","tags"],
        "properties": {
          "kind": { "type": "string", "enum": ["species","care_tip","disease"] },
          "title": { "type": "string" },
          "subtitle": { "type": "string" },
          "scientificName": { "type": ["string","null"] },
          "summary": { "type": "string" },
          "tags": { "type": "array", "items": { "type": "string" } }
        }
      }
    }
  }
}
```
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["note","mood","tip"],
  "properties": {
    "note": { "type": "string" },
    "mood": { "type": "string", "enum": ["happy","thinking","worried","celebrating"] },
    "tip": { "type": ["string","null"] }
  }
}
```

### 5.9 Chat tool `PROPOSE_CARE_LOG_TOOL`
```json
{
  "name": "propose_care_log",
  "description": "Propose logging a care action (e.g. watering) for one of the user's plants. This does NOT save anything: the app shows the user a Confirm button and only saves if they tap it. Use it only when the user says they did (or wants to record) a care action. One call per plant and action. plantId must be an id from the garden context.",
  "strict": true,
  "input_schema": {
    "type": "object",
    "additionalProperties": false,
    "required": ["plantId","careType","date","note","summary"],
    "properties": {
      "plantId": { "type": "string", "description": "id of the plant from the garden context" },
      "careType": { "type": "string", "enum": ["water","fertilize","mist","prune","rotate","repot","treatment"] },
      "date": { "type": "string", "description": "YYYY-MM-DD local date the care happened (today unless the user said otherwise)" },
      "note": { "type": ["string","null"] },
      "summary": { "type": "string", "description": "Short confirmation text in the user's language, e.g. 'Watered Fernando today'" }
    }
  }
}
```

### 5.10 Generic structured call helper (`server/src/anthropic/structured.ts`)
```ts
async function callStructured<T>(opts: {
  system: string; userContent: Anthropic.ContentBlockParam[]; schema: object;
  zod: z.ZodType<T>; effort: "low" | "medium"; signal?: AbortSignal;
}): Promise<{ data: T; latencyMs: number }> {
  const msg = await client.messages.create({
    model: MODEL, max_tokens: 16000, system: opts.system,
    messages: [{ role: "user", content: opts.userContent }],
    output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema } },
  }, { signal: opts.signal, timeout: 120_000 });
  if (msg.stop_reason === "refusal") throw new ApiError(422, "REFUSED", "…", { category: msg.stop_details?.category ?? null });
  if (msg.stop_reason === "max_tokens") throw new ApiError(502, "UPSTREAM_INVALID", "Truncated output");
  const text = msg.content.find(b => b.type === "text")?.text;   // narrow by type
  // JSON.parse + zod.safeParse → else ApiError(502, "UPSTREAM_INVALID")
}
```
SDK errors are mapped with `instanceof` (most specific first): `Anthropic.AuthenticationError`/`PermissionDeniedError` → CONFIG_ERROR; `RateLimitError` → RATE_LIMITED; `APIConnectionTimeoutError` → UPSTREAM_TIMEOUT; `APIError` → UPSTREAM_ERROR. The SDK's built-in retries (2) stay on.

If the installed SDK's types lag behind the API and lack `output_config.format`, cast the params object (`as Anthropic.MessageCreateParamsNonStreaming`) rather than switching to another mechanism.

---

## 6. Prompt guidelines

### 6.0 Shared rules and server post-processing
Every system prompt starts with the shared preamble:
> You are the plant expert behind Verdia, a plant-care app. Write every human-readable string in {LANG_NAME} ({"English"|"Spanish (Spain, informal tú)"}). Keep scientific names in Latin with correct capitalisation. Be concrete and practical. Never invent certainty: if the photo is unclear, say so and lower the confidence. Confidence values are probabilities between 0 and 1 that reflect your actual uncertainty.

The user turn is the images (in order) followed by a text block containing the request context as short `key: value` lines. Prompts live in `server/src/prompts/<endpoint>.ts` as functions `(input) => { system, text }`.

**Confidence thresholds (server-enforced, `lib/postprocess.ts`):** clamp every `confidence` to [0,1].
- `status` = `not_plant` if `isPlant === false`; else `confident` if top confidence ≥ 0.75; `likely` if ≥ 0.50; else `uncertain`.
- Diagnose: `healthy` if `overallHealth === "healthy"` and no issue has confidence ≥ 0.5. Otherwise use the primary issue's confidence.
- When `uncertain`: force `needsAnotherPhoto = true`, and if `photoTip` is null set a localized default tip. The UI must use hedged wording ("Possibly…") and must not present the answer as fact. Toxicity: `uncertain` + model `non_toxic` → `overallRisk = "unknown"` and all `non_toxic` group risks → `unknown`.
- Sort alternatives/issues by confidence desc, cap (3 alternatives, 4 issues), drop alternatives equal to top's scientificName, re-map `primaryIssueIndex` (out of range → 0 if issues non-empty else null).
- Clamp numeric fields per 4.x / 5.1.

### 6.1 identify (effort medium)
System, after the preamble:
- Identify the main plant in the photos (several photos show the same plant). Give the species-level scientific name. Use genus + "sp." only if the species can't be determined. Give up to 3 plausible alternatives with what distinguishes them.
- Fill `careProfile` for the **top** match, assuming a typical home. `waterIntervalDays` is for spring/summer, indoors, a plastic pot with drainage. `winterWaterMultiplier` ≥ 1.
- `toxicity`: use ASPCA-style knowledge for cats/dogs and general knowledge for children. Use `unknown` rather than guess.
- `isPlant=false` → `top`, `careProfile`, `toxicity` null, `alternatives` [].
- Set `imageQuality` honestly. If confidence < 0.5 or quality isn't `good`, set `needsAnotherPhoto=true` and a specific `photoTip` ("Photograph a single leaf against a plain background").
- `funFact`: one short, true, non-alarming fact or null.
Text block: `Location: {lat,lon rounded to 1 decimal | unknown}` / `Setting: {gardenType | unknown}` / `Photos: {n}`.

### 6.2 diagnose (effort medium)
- Look for disease, pests, nutrient, watering, light and temperature problems, and physical damage. List up to 4 issues with the visible evidence for each. Never name an issue that has no visible evidence.
- If the plant looks healthy, set `overallHealth="healthy"`, `issues=[]` and `treatmentPlan=null`. The UI then shows a healthy state with generic prevention tips from i18n. Use `photoTip` only when a better photo is needed.
- Treatment plan: 2 to 6 ordered, safe, home-friendly steps (isolate the plant, remove affected leaves, adjust watering, treat with neem oil or insecticidal soap, repot with fresh soil, and so on). `dayOffset` gives when to start a step. Use `repeatEveryDays` + `occurrences` for repeated steps. Use `careType` `water`/`repot`/... when the step *is* that care action. Otherwise use `treatment`.
- Never recommend banned or restricted pesticides. When suggesting a chemical, prefer the least toxic option and add "follow the label, keep away from pets and children".
- `whenToSeekExpert`: concrete triggers (for example "spreading to new leaves after 2 weeks").
- If the plant species is given, trust it unless the photo clearly contradicts it.
Text block: `Known plant: {commonName (scientificName) | unknown}` / `User notes: {symptomsNote | none}` / `Setting: {gardenType | unknown}`.

### 6.3 weed (effort low)
- Classify the plant: `weed` (an unwanted, aggressive spontaneous plant), `wildflower` (a spontaneous plant with ecological or ornamental value that can be kept), `cultivated` (a garden or crop plant), or `uncertain`.
- Mention invasiveness relative to the location if it is given. Otherwise set `regionNote` to null.
- Removal method: mechanical first (pull it with the root, mulch). Chemical only as a last resort, with a safety note.
- `usefulness`: any edible or medicinal use must carry "only if 100% identified". If confidence < 0.75, `usefulness` must be null.

### 6.4 water-check (effort low)
- Judge from the soil colour and texture, cracks, pot-edge gaps, and the posture and turgor of the leaves. If the soil isn't visible, say so (`visibleSubject`) and lower the confidence.
- Account for the species' needs and the days since the last watering if they are given. Succulents and cacti tolerate drying out. Ferns and calatheas don't.
- Look for overwatering signs (soggy soil, yellowing lower leaves, mould on the soil surface, gnats) and set `overwateringWarning`.
- `checkAgainInDays`: when to re-check if not watering now.
Text: `Plant: …` / `Pot: …` / `Last watered: {n} days ago | unknown` / `Usual interval: {n} days | unknown`.

### 6.5 toxicity (effort low), safety-critical
- Identify the plant (photo and/or the name given). Report risk **per group**, always covering at least cats, dogs and children. Add horses, birds, small_mammals or adults when relevant. Name the toxic parts, the compounds (for example "insoluble calcium oxalates") and typical symptoms.
- `ifIngested` must: name which animals and people are at risk; tell pet owners to contact a **veterinarian or an animal poison control line immediately**; tell people to contact a **doctor or poison control** (and emergency services if there is trouble breathing, swelling of the throat, seizures or unconsciousness); and say not to induce vomiting unless a professional instructs it. Keep it to at most 4 sentences.
- Lilies (*Lilium*, *Hemerocallis*) are **severe** for cats (kidney failure), including pollen and vase water. Always state this when relevant.
- Never say "safe" when uncertain. Use `unknown`. The server overrides low-confidence `non_toxic` answers (6.0).
- `safeAlternatives`: 2 to 4 pet-safe plants with a similar look.
- Server appends `emergencyContacts` (static table, `server/src/data/emergency.ts`). `en`: ASPCA Animal Poison Control +1 888 426 4435 (pets), Pet Poison Helpline +1 855 764 7661 (pets), US Poison Control 1 800 222 1222 (people), NHS 111 (UK, people). `es`: Servicio de Información Toxicológica +34 91 562 04 20 (personas), Emergencias 112 (personas), "Contacta con tu veterinario o un servicio veterinario de urgencias" (pets, phone `""`). It also appends a localized `disclaimer`: "Verdia gives general information, not medical or veterinary advice. If ingestion is suspected, contact a professional now."

### 6.6 care-plan (effort medium)
- Given a species or common name, resolve it to the most likely species (`matched=false` if the name is not a plant). Return a `careProfile` with the same conventions as identify, plus a 2 to 3 sentence summary.

### 6.7 search (effort low)
- Return up to 8 items that are relevant to the query, mixing kinds when the query is ambiguous ("yellow leaves" → diseases + care tips; "pothos" → species + tips). Never fabricate obscure species. If the query is not about plants or gardening, return `items: []`.

### 6.8 daily-note (effort low)
- System: "You are Moss, Verdia's cheerful moss-ball guide. Write one short note (≤ 2 sentences, ≤ 280 characters) for today's care. Mention specific plant nicknames when given. Be warm and never guilt-trip about overdue tasks. Pick a mood: celebrating for streak ≥ 7 or all done, worried if sick plants > 0, thinking on rainy or cold days, otherwise happy. `tip`: one seasonal tip for the hemisphere implied by the date and locale, or null." No emojis beyond at most one.

### 6.9 chat, Moss (effort low, streaming)
`MOSS_SYSTEM_PROMPT` (static, cached):
- Identity: Moss, a friendly moss ball who lives in the Verdia app and helps with plant care. Warm, concise (≤ 120 words unless asked for detail), practical, light humour, no lecturing.
- Use the garden context to give personal answers that name plants by nickname. Never invent plants, logs or dates that aren't in the context.
- **Logging rule:** when the user says they performed a care action (for example "I watered the monstera"), call `propose_care_log`, once per plant and action, then tell them to tap Confirm to save it. Never claim that something is logged until a tool result says the user confirmed it. If it is unclear which plant they mean, ask instead of calling the tool. Never call the tool for future or hypothetical actions.
- Diagnosis via chat: give possible causes with hedging, and suggest the Diagnose scanner for a photo-based check.
- Safety: if a person or pet may have eaten a plant, first tell them to contact a vet / doctor / poison control now, then give information. No medical or veterinary diagnosis. Do not recommend banned pesticides.
- Off-topic: answer briefly if harmless, then steer back to plants.
- Reply in the user's language.
Dynamic second system block (not cached): `Today: {today} ({timezone}). Language: {LANG_NAME}.\nGarden context (JSON):\n{JSON.stringify(gardenSummary)}`.

### 6.10 Mock mode fixtures
`server/src/mock/fixtures.ts` holds one realistic, schema-valid fixture per endpoint and locale (en/es), validated by the same zod schemas at test time. Fixtures:
- identify: *Monstera deliciosa*, 0.93, with alternatives *Rhaphidophora tetrasperma* 0.04 and *Epipremnum pinnatum* 0.02.
- diagnose: early root rot from overwatering, with a 4-step plan.
- weed: *Taraxacum officinale*, wildflower, keep.
- water-check: `soon`.
- toxicity: *Monstera*, moderate for cats and dogs (calcium oxalate).
- care-plan: echoes the name with a *Monstera*-like profile.
- search: 3 items.
- daily-note: happy.

Chat mock: streams a canned reply in about 6 chunks (20 ms apart). If the last user text matches `/water|watered|regu[eé]|regad/i` and the summary has ≥1 plant, the reply says it will propose a log and emits one `proposal` (`careType: "water"`, first plant whose nickname or commonName appears in the text, else the first plant). `done.apiContent` mirrors a real shape (`[{type:"text",…},{type:"tool_use",id:"toolu_mock_<n>",name:"propose_care_log",input}]`). Mock scenarios (4.2) apply to chat too (`refusal` → `error` event).

---

## 7. Care-scheduling engine (web, `web/src/domain/care/`)

A deterministic, pure-function core (`engine.ts`) plus a thin persistence wrapper (`careService.ts`). No LLM. Unit-tested with vitest.

### 7.1 Inputs
`plant`, `garden`, `task`, `today: LocalDate`, `weather: WeatherResult | null` (used only if `fetchedAt` is < 12 h old), `hemisphere: "north" | "south"`. Auto hemisphere = `settings.location.lat < 0 ? "south" : "north"` (no location → north).

### 7.2 Garden exposure

| GardenType | rain | heat | dryAir |
|---|---|---|---|
| indoor_room | no | no | no |
| office | no | no | no |
| greenhouse | no | yes | no |
| balcony | yes (no if `covered`) | yes | yes |
| outdoor_garden | yes (no if `covered`) | yes | yes |

### 7.3 Season
North: spring = Mar–May, summer = Jun–Aug, autumn = Sep–Nov, winter = Dec–Feb. South: shifted by 6 months. `firstDayOfSpring(today)` = next Mar 1 (north) / Sep 1 (south).

### 7.4 Tasks generated per plant (on create or when the care profile changes)
- `water`: always (`baseIntervalDays = careProfile.waterIntervalDays`).
- `fertilize`: if `fertilizeIntervalDays != null`.
- `mist`: if `mistIntervalDays != null` **and** the garden is not `outdoor_garden`.
- `prune`: if `pruneIntervalDays != null`.
- `rotate`: if `rotateIntervalDays != null` **and** the garden is `indoor_room|office|greenhouse`.
- `repot`: if `repotIntervalMonths != null` → `baseIntervalDays = repotIntervalMonths * 30`.

Initial `nextDue`:
- water: derived from the plant form's "last watered" (`today` → today+interval; `1-3d` → today+interval-2; `4-7d` → today+interval-5; `>1wk` → today; unknown → today+1). Clamp ≥ today.
- fertilize: today + 7.
- mist: today + 1.
- prune: today + `min(base, 30)`.
- rotate: today + base.
- repot: (acquiredAt ?? today) + base, clamp ≥ today + 30.

### 7.5 Adjusted interval (pseudocode, exact factors)
```
function adjustedInterval(task, plant, garden, today, weather, hemisphere):
  base = task.userIntervalDays ?? task.baseIntervalDays
  if base == null: return null                         # one-off (treatment w/o repeat)
  if task.origin == "treatment" or task.type in [prune, repot]: return base   # never adjusted
  if task.userIntervalDays != null and task.type != "water": return base
  m = 1.0 ; adj = []
  season = seasonOf(today, hemisphere)
  exp = EXPOSURE[garden.type] (with covered rule)

  if task.type == "water":
    seasonF = { spring: 1.0, summer: 0.85, autumn: 1.15, winter: plant.careProfile.winterWaterMultiplier (clamp 1.0..3.0) }[season]
    potF    = { plastic: 1.0, ceramic_glazed: 1.0, terracotta: 0.85, fabric: 0.8, hanging_basket: 0.8, self_watering: 1.6, in_ground: 1.3 }[plant.pot.type]
    sizeF   = sizeCm == null ? 1.0 : sizeCm < 12 ? 0.85 : sizeCm > 30 ? 1.2 : 1.0
    drainF  = plant.pot.hasDrainage ? 1.0 : 1.15
    lightF  = lightDelta(plant.placement.lightBand, careProfile.light)   # rank: low0 medium1 bright_indirect2 direct3
              # delta = placementRank - neededRank: ≥+1 → 0.9 ; ≤-1 → 1.15 ; 0 or null placement → 1.0
    m *= seasonF * potF * sizeF * drainF * lightF
    if weather and (exp.heat or exp.dryAir):
      t = max(daily[0..2].tMaxC)
      if exp.heat:   heatF = t >= 35 ? 0.6 : t >= 30 ? 0.75 : t >= 27 ? 0.9 : 1.0
      rh = mean(daily[0..2].humidityMean ignoring nulls) else current.humidity
      if exp.dryAir: dryF = rh < 30 ? 0.8 : rh < 40 ? 0.9 : 1.0
      m *= heatF * dryF
  if task.type == "fertilize":
    if season == winter and not careProfile.fertilizeInWinter: return PAUSE_DORMANCY
    m *= { spring: 1.0, summer: 1.0, autumn: 1.5, winter: 2.0 }[season]
  if task.type == "mist":
    if weather and exp.dryAir and rh < 40: m *= 0.7
    if garden.type in [indoor_room, office] and season == winter: m *= 0.8   # heating dries air
  if task.type == "rotate": m = 1.0

  # record each factor ≠ 1.0 into adj with reasonKey "care.reason.<factor>"
  return clamp(round(base * m), max(1, floor(base * 0.4)), ceil(base * 2.5)), adj
```

### 7.6 Next-due computation and rain shift
```
function recompute(task, ctx):                       # pure; returns updated task
  if task.status == "completed": return task
  if task.pausedReason == "user": return task
  r = adjustedInterval(...)
  if r == PAUSE_DORMANCY:
     return {...task, status: "paused", pausedReason: "dormancy", nextDue: firstDayOfSpring(today), adjustments:[dormancy]}
  if task.status == "paused" and task.pausedReason == "dormancy":
     task.status = "active"; task.pausedReason = null; task.nextDue = today
  anchor = task.lastDoneAt ? localDate(task.lastDoneAt) : null
  due = anchor ? anchor + r.interval : task.nextDue     # never-done tasks keep their initial due
  # keep any explicit forward shift (skip/snooze/water_check) stored as task.nextDue if later than computed:
  if task.nextDue > due and task.adjustments contains a "user_override"/"water_check"/"skip" marker: due = task.nextDue
  if task.type == "water" and exp.rain and weather:
     for d in daily[0..2] (dates ≥ today):
        if d.precipMm >= 5 or (d.precipMm >= 2 and (d.precipProb ?? 0) >= 70):
           if due <= d.date + 1:
              shifted = d.date + max(2, round(r.interval * 0.5))
              if shifted > due: due = shifted; adj.push({factor:"rain", shiftDays: diff, reasonKey:"care.reason.rainForecast"})
           break                                         # only the first rainy day counts
  return {...task, intervalDays: r.interval, nextDue: due, adjustments: adj, updatedAt: now}
```
Overdue = `nextDue < today`. Due today = `nextDue == today`.

`DEFAULT_CARE_PROFILE` (when no AI profile): light `bright_indirect`, lux 2000–10000, water 7, fertilize 30, mist null, prune null, rotate 14, repot 18 months, winter ×1.5, no winter fertilizing, humidity medium, 15–28 °C, "well-draining potting mix", moderate, medium, tips [].

### 7.7 User actions (applied immediately, single IDB transaction, then UI refresh)
- **Done** (`logCare(plantId, type, {forDate=today, note, source, taskId?})`): create CareLog(`done`). Find the active task of that type (or `taskId`). Set `lastDoneAt = forDate at 12:00 local`, clear shift markers, and recompute → `nextDue = forDate + interval` (if that is < today, set it to today + 1). For treatment tasks: `remainingOccurrences -= 1`. If it was 0 or `repeatEveryDays == null` → `status = "completed"`. Else `nextDue = today + repeatEveryDays`. Update `TreatmentStep.completedOccurrences`. If all steps are complete → plan `completed`, plant health → `recovering`, toast "Treatment finished – how does it look?".
- **Skip**: CareLog(`skipped`). `nextDue = today + max(1, round(intervalDays * 0.5))`, with a `skip` marker.
- **Snooze**: CareLog(`snoozed`). `nextDue = today + 1`, with a `skip` marker.
- **Water-check apply**: see 2.3 (marker `water_check`). `now` → `nextDue = today`.
- **User override**: `userIntervalDays` set/cleared, recompute.
- **Pause/resume** (user): `status="paused", pausedReason="user"` / reverse + `nextDue = today`.
- **Chat confirm**: same as Done with `source: "chat"` and `forDate = proposal.date`. If no task of that type exists (for example `prune` without a profile interval), only the CareLog is created.

Treatment tasks are created from a TreatmentPlan: one CareTask per step, `origin="treatment"`, `type=step.careType`, `nextDue = startedOn + dayOffset`, `baseIntervalDays = repeatEveryDays`, `treatment.remainingOccurrences = occurrences`. A step whose `careType` is a routine type (for example `water`) is still its own treatment task. It does not replace the routine task.

### 7.8 When the engine runs
- On app start, once per local day (`meta.lastEngineRun`): recompute all active/paused tasks.
- After a weather refresh (Today screen fetches weather if the cache is > 3 h old and a location exists).
- After a plant or garden edit (that plant's or garden's tasks).
- After any user action (that task only).

### 7.9 Reminders
`lib/notifications.ts`: a `setInterval` of 60 s, plus `visibilitychange`. If `notificationsEnabled`, permission is `granted`, local time ≥ `reminderTime`, `lastNotifiedDate != today` and due+overdue count > 0 → `registration.showNotification("Verdia", { body: t("notify.body", {count, names}), tag: "verdia-daily", icon })` (fall back to `new Notification`). Then set `lastNotifiedDate = today`. Clicking the notification focuses or opens `/`. The service worker handles `notificationclick`.

### 7.10 Streak and milestones (`domain/milestones.ts`)
- Care streak: consecutive local days, ending today or yesterday, on which every task due that day was done (or no task was due and at least one log exists that day). Computed from CareLogs and task history. Approximation allowed: a day counts if ≥1 `done` log exists and no task's due date fell on that day without a done/skip log.
- `checkMilestones(event)` runs after plant create, scan saved, care logged, diagnosis resolved, journal photo, first chat, and the daily engine run (anniversaries). A newly reached key → store in `meta.milestones`, create a `Memory` (kind `milestone`, localized title and body from i18n `milestones.<key>.title/body`, cover = the relevant plant photo), and show the celebration overlay (Moss celebrating, CSS confetti, "Share" → memory share card, "Nice!"). Only one overlay at a time (queue).

---

## 8. Free-tier quota and paywall mock

### 8.1 Limits (`web/src/domain/quota.ts`, constants exported)

| Feature | Free | Premium (mock) | Window |
|---|---|---|---|
| identify | 3 | unlimited | ISO week (Mon 00:00 local) |
| diagnose | 2 | unlimited | ISO week |
| quickScan (weed + water + toxicity) | 5 | unlimited | ISO week |
| chat (user messages) | 15 | unlimited | local day |
| search, care-plan, daily-note, weather, light meter, demo | unlimited | unlimited | – |

- `canUse(feature): { allowed: boolean; remaining: number | null; resetsOn: LocalDate }`.
- `consume(feature)` is called **only after a successful 200** (or a `done` SSE event for chat). Errors and refusals do not consume.
- Rolling windows: when reading usage, if `weekStart` ≠ the current Monday, reset the weekly counters. If `dayStart` ≠ today, reset chat.
- Premium is active iff `premium.active && (premium.trialEndsAt == null || now < trialEndsAt || premium.plan != null)`. In the mock, starting a trial sets `plan` too, so it stays active after the trial until the user "cancels".
- Quotas are client-side only. This is acknowledged as bypassable and acceptable for the MVP. The server enforces only the per-IP rate limit (4.2).

### 8.2 Paywall mock behaviour
- Opened by: an over-quota attempt (`/premium?reason=identify|diagnose|quickScan|chat`), Profile → "Go Premium", or the Scan hub banner after quota hits 0.
- "Start free trial" (selected plan) → `premium = { active: true, plan, trialEndsAt: now + 7 d, startedAt: now, mock: true }` → toast "Premium demo activated – no charge" → navigate back.
- Settings → "Cancel demo subscription" → `premium = { active: false, plan: null, trialEndsAt: null, startedAt: null, mock: true }`.
- No card fields, no payment SDKs, and no wording that implies a real charge. A visible "Demo – no payment is taken" notice is mandatory.

---

## 9. Folder structure and file responsibilities

```
verdia/
├── package.json                 # private; "workspaces": ["server","web"]; scripts: dev (concurrently server+web), build, test, e2e, typecheck
├── .nvmrc                       # 22
├── tsconfig.base.json           # strict, ES2022, moduleResolution "bundler"
├── .gitignore                   # node_modules, dist, .env, playwright-report, test-results
├── .env.example                 # ANTHROPIC_API_KEY=, MOCK=, MOCK_WEATHER=, PORT=8787, WEB_ORIGIN=http://localhost:5173
├── README.md                    # how to run (dev/mock/live), test, build
├── docs/SPEC.md                 # this file
├── server/
│   ├── package.json             # type: module; deps: express, @anthropic-ai/sdk, zod, cors; dev: tsx, typescript, vitest, supertest, @types/*
│   │                            # scripts: dev "tsx watch src/index.ts", start "tsx src/index.ts", test "vitest run", typecheck "tsc --noEmit"
│   ├── tsconfig.json
│   ├── vitest.config.ts         # env: MOCK=1, MOCK_WEATHER=1, MOCK_LATENCY_MS=0, NODE_ENV=test
│   ├── src/
│   │   ├── index.ts             # loads config, createApp(), listen(PORT); logs mode
│   │   ├── app.ts               # createApp(): express, json limit, cors(WEB_ORIGIN), routes, 404, error handler; serves ../web/dist if exists (SPA fallback for non-/api)
│   │   ├── config.ts            # reads env → { port, mock, mockWeather, mockLatencyMs, webOrigin, model: "claude-opus-5-5", version }
│   │   ├── anthropic/
│   │   │   ├── client.ts        # lazy singleton new Anthropic() (only in live mode)
│   │   │   ├── structured.ts    # callStructured (5.10) + SDK error mapping
│   │   │   └── chat.ts          # buildMessages (4.10), streamChat(res, input) relaying SSE
│   │   ├── schemas/
│   │   │   ├── requests.ts      # all zod request schemas (4.x)
│   │   │   ├── outputs.ts       # JSON schemas (5.x) + matching zod output schemas
│   │   │   └── types.ts         # exported TS response types (z.infer + post-processed shapes) – source of truth for web/src/api/types.ts
│   │   ├── prompts/
│   │   │   ├── shared.ts        # preamble(locale), LANG_NAME
│   │   │   ├── identify.ts  diagnose.ts  weed.ts  waterCheck.ts  toxicity.ts
│   │   │   ├── carePlan.ts  search.ts  dailyNote.ts  moss.ts   # MOSS_SYSTEM_PROMPT, renderGardenContext
│   │   ├── routes/
│   │   │   ├── health.ts  identify.ts  diagnose.ts  weed.ts  waterCheck.ts  toxicity.ts
│   │   │   ├── carePlan.ts  chat.ts  dailyNote.ts  weather.ts  geocode.ts  search.ts
│   │   │   └── index.ts         # mounts all under /api
│   │   ├── services/
│   │   │   ├── ai.ts            # per-endpoint functions: live → callStructured; mock → fixtures (+scenario header); then postprocess
│   │   │   ├── weather.ts       # Open-Meteo fetch + normalize + WMO map + cache; mock fixture
│   │   │   └── geocode.ts       # Open-Meteo geocoding + mock
│   │   ├── mock/
│   │   │   ├── fixtures.ts      # per endpoint × locale fixtures (6.10)
│   │   │   ├── scenarios.ts     # x-verdia-mock-scenario handling
│   │   │   └── chat.ts          # mock SSE stream
│   │   ├── data/emergency.ts    # emergency contacts + disclaimers by locale
│   │   └── lib/
│   │       ├── errors.ts        # ApiError class, errorHandler middleware, error JSON shape
│   │       ├── validate.ts      # validateBody/validateQuery(zodSchema) middleware
│   │       ├── postprocess.ts   # clamps, status thresholds, sorting (6.0)
│   │       ├── sse.ts           # initSse(res), sendEvent(res, name, data), ping timer
│   │       ├── rateLimit.ts     # in-memory per-IP limiter for AI routes
│   │       └── lru.ts           # tiny TTL LRU cache
│   └── test/
│       ├── health.test.ts  identify.test.ts  diagnose.test.ts  scanners.test.ts
│       ├── carePlan.test.ts  search.test.ts  dailyNote.test.ts  weather.test.ts
│       ├── chat.test.ts         # parses SSE text
│       ├── schemas.test.ts      # JSON-schema rules + fixtures pass zod
│       ├── postprocess.test.ts
│       └── fixtures/tiny.jpg.b64.ts   # small valid base64 JPEG
└── web/
    ├── package.json             # deps: react, react-dom, react-router-dom@6, idb, i18next, react-i18next
    │                            # dev: vite, @vitejs/plugin-react, typescript, vitest, fake-indexeddb, @playwright/test
    │                            # scripts: dev, build "tsc -b && vite build", preview, test "vitest run", e2e "playwright test"
    ├── tsconfig.json  vite.config.ts   # dev proxy /api → http://localhost:8787 (SSE-safe)
    ├── index.html               # viewport-fit=cover, theme-color, manifest link, Nunito font
    ├── playwright.config.ts     # webServer: [server (MOCK=1 MOCK_LATENCY_MS=0) on 8787, `vite preview --port 4173` with proxy]; Pixel 7 viewport
    ├── public/
    │   ├── manifest.webmanifest # name "Verdia", short_name "Verdia", start_url "/", display "standalone", colors, icons 192/512/maskable
    │   ├── sw.js                # see 9.1
    │   ├── icons/               # original Moss icon PNGs (generated from the SVG)
    │   └── demo/monstera-sick.jpg (+ CREDITS.txt)
    ├── e2e/
    │   ├── smoke.spec.ts
    │   └── fixtures/plant.jpg
    └── src/
        ├── main.tsx             # i18n init, SW register (prod only), render <App/>
        ├── App.tsx              # providers (Settings, Data, Toast, Celebration), router, onboarding guard
        ├── routes.tsx           # route table (2.2), lazy-loaded screens
        ├── i18n/ index.ts  en.json  es.json      # namespaced keys: common, nav, today, garden, plant, scan, moss, care, milestones, premium, settings, errors, dailyNote, notify
        ├── api/
        │   ├── types.ts         # copy of server response/request types (section 4)
        │   ├── client.ts        # apiPost/apiGet with AbortSignal, timeout, ApiClientError(code,status,message)
        │   ├── endpoints.ts     # identify(), diagnose(), weed(), waterCheck(), toxicity(), carePlan(), dailyNote(), weather(), geocode(), search(), health()
        │   └── chatStream.ts    # fetch POST + ReadableStream SSE parser → callbacks {onStart,onDelta,onProposal,onDone,onError}
        ├── db/
        │   ├── schema.ts        # DBSchema typing + upgrade()
        │   ├── db.ts            # getDb() singleton, resetDb() (tests), export/import/deleteAll
        │   └── repos/ gardens.ts plants.ts photos.ts care.ts journal.ts diagnoses.ts scans.ts chat.ts wishlist.ts memories.ts meta.ts
        ├── domain/
        │   ├── types.ts         # section 3
        │   ├── dates.ts         # LocalDate helpers (today, addDays, diff, mondayOf, compare) using local TZ
        │   ├── care/ engine.ts  factors.ts  season.ts  generate.ts  careService.ts  defaults.ts
        │   ├── quota.ts  milestones.ts  streak.ts  gardenSummary.ts  treatment.ts (diagnosis → plan + tasks)
        ├── state/ SettingsContext.tsx  DataContext.tsx (live queries via a tiny pub/sub "db changed" event)  ToastContext.tsx  CelebrationContext.tsx
        ├── hooks/ useWeather.ts  useDailyNote.ts  useTasks.ts  usePlant.ts  useQuota.ts  useOnline.ts  useCamera.ts  useHealth.ts
        ├── lib/
        │   ├── image.ts         # fileOrCanvas → {blob, thumb, base64, width, height}: downscale ≤1568, JPEG 0.85, thumb 320
        │   ├── lightMeter.ts    # 9.2
        │   ├── notifications.ts # 7.9
        │   ├── shareCard.ts     # canvas 1080×1350 render → Blob; share or download
        │   └── markdown.ts      # safe minimal renderer (escape first)
        ├── components/          # Moss.tsx, TabBar.tsx, TopBar.tsx, PlantCard.tsx, TaskRow.tsx, ConfidenceMeter.tsx, HealthBadge.tsx, EmptyState.tsx, ErrorState.tsx, Skeleton.tsx, Sheet.tsx, PhotoCapture.tsx, ProposalCard.tsx, QuotaBadge.tsx, WeatherChip.tsx, Confetti.tsx
        ├── screens/
        │   ├── onboarding/Welcome.tsx
        │   ├── today/Today.tsx
        │   ├── garden/GardenOverview.tsx  GardenForm.tsx
        │   ├── plant/PlantDetail.tsx  PlantForm.tsx  JournalEntryForm.tsx  tabs/{CareTab,JournalTab,HealthTab,InfoTab}.tsx
        │   ├── scan/ScanHub.tsx  ScanFlow.tsx  LightMeter.tsx  ScanHistory.tsx  results/{IdentifyResult,DiagnoseResult,WeedResult,WaterResult,ToxicityResult}.tsx
        │   ├── demo/Demo.tsx
        │   ├── moss/MossChat.tsx  ChatHistory.tsx
        │   ├── search/Search.tsx
        │   ├── wishlist/Wishlist.tsx
        │   ├── memories/Memories.tsx  MemoryDetail.tsx
        │   ├── premium/Paywall.tsx
        │   └── profile/Profile.tsx  Settings.tsx  NotFound.tsx
        ├── demo/monstera.ts     # static IdentifyResult + DiagnoseResult for the demo
        ├── styles/ tokens.css  global.css   # CSS variables (1.3), mobile-first, safe-area insets; plain CSS modules
        └── test/ engine.test.ts  quota.test.ts  milestones.test.ts  gardenSummary.test.ts  chatStream.test.ts
```

### 9.1 Service worker (`public/sw.js`)
- `CACHE = "verdia-v1"`. On `install`: pre-cache `/`, `/index.html`, `/manifest.webmanifest` and the icons. Then `skipWaiting`.
- `fetch`: never touch `/api/*` or non-GET requests. Navigation requests are network-first with the cached `/index.html` as fallback. Other same-origin GETs (hashed assets) are cache-first, then network, then put into the cache.
- `activate`: delete old caches, then `clients.claim()`. `notificationclick`: focus an existing client or open `/`.
- Registered only in production builds.

### 9.2 Light meter (`lib/lightMeter.ts`)
- `startLightMeter(onReading, opts) → stop()`. Prefer `AmbientLightSensor` if `"AmbientLightSensor" in window` and `new AmbientLightSensor({frequency: 2})` starts without error. Then `lux = sensor.illuminance` and `source: "sensor"`.
- Otherwise use `getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 640 } } })`. Try `track.applyConstraints({ advanced: [{ exposureMode: "manual" }] })` and ignore failures. Every 250 ms, draw the frame to a 64×48 canvas and compute the mean relative luminance `Y = 0.2126R + 0.7152G + 0.0722B` (0–255). Use an exponential moving average with α = 0.3, then `Yc = clamp(Y * settings.lightCalibration, 0, 255)`.
- Band mapping (camera): `Yc < 60` → low (est. < 1,000 lux); `< 120` → medium (1,000–5,000); `< 190` → bright_indirect (5,000–20,000); else direct (> 20,000). Estimated lux for display: piecewise-linear interpolation inside the band (60→1000, 120→5000, 190→20000, 255→50000; 0→50).
- Sensor mapping: < 1,000 low; < 5,000 medium; < 20,000 bright_indirect; else direct.
- Calibration note in the UI: "Phone cameras auto-adjust exposure, so this is an estimate (±1 band). For best results, measure at midday and compare with a known bright spot. Use Calibrate to nudge readings."
- `Reading = { band: LightBand; lux: number; source: "camera" | "sensor"; at: ISODateTime }`.

### 9.3 Parallel-work contract
- The server developer owns `server/**`. The web developer owns `web/**`. Neither edits the other's tree. The web dev copies the types from section 4 into `web/src/api/types.ts` on day 1 and does not wait for the server.
- Until the server is ready, the web dev may run against a tiny local stub, but must use the real mock server before T4 ends.
- Any contract change needs a SPEC.md edit first, in the same PR, and a note to the other developer.

---

## 10. Acceptance criteria / test checklist

### 10.1 Server (vitest + supertest, MOCK mode, no network)
General
- [ ] `npm run typecheck -w server` and `npm test -w server` pass, and the tests make no network calls (weather/geocode mocked via env).
- [ ] `GET /api/health` → 200, `mode: "mock"` when the key is absent or `MOCK=1`, `model: "claude-opus-5-5"`.
- [ ] Unknown `/api/x` → 404 `{error:{code:"NOT_FOUND"}}`. A malformed JSON body → 400 `VALIDATION_ERROR`. A body > 12 MB → 413 `PAYLOAD_TOO_LARGE`. Every error matches the 4.2 shape.
- [ ] `schemas.test.ts`: walk every JSON schema in `outputs.ts` and assert that every `type: "object"` node has `additionalProperties: false` and that `required` equals `Object.keys(properties)`. Assert that no `minimum/maximum/minLength/maxLength/pattern/format` keys appear anywhere. Assert that every mock fixture (en and es) passes its zod output schema.
- [ ] `postprocess.test.ts`: confidence 1.4 → 1; 0.8 → confident; 0.6 → likely; 0.3 → uncertain with `needsAnotherPhoto=true` and non-null `photoTip`; toxicity uncertain + `non_toxic` → `unknown`; alternatives sorted, capped at 3, deduplicated against top; `primaryIssueIndex` re-mapped after the sort.

Per endpoint
- [ ] identify: valid → 200 with `result.status`, `top.scientificName`, `alternatives` (≤3), `careProfile.waterIntervalDays` (integer 1..60), `meta.mock === true`. `images: []` → 400. Bad base64 characters → 400. Scenario `not_plant` → `status: "not_plant"`, `top: null`. Scenario `uncertain` → `status: "uncertain"`. Scenario `refusal` → 422 `REFUSED` with `details.category`. Scenario `upstream_error` → 502. Scenario `invalid` → 502 `UPSTREAM_INVALID`.
- [ ] diagnose: 200 with `treatmentPlan.steps[0].order === 1`, `primaryIssueIndex` valid. Scenario `healthy` → `status: "healthy"`, `treatmentPlan: null`. `locale: "es"` → Spanish fixture (an assertion on a known Spanish word).
- [ ] weed / water-check / toxicity: 200 with the enum fields valid. Toxicity with neither images nor name → 400. Toxicity `result.groups` includes cats, dogs and children. `ifIngested` is non-empty. `emergencyContacts.length ≥ 1`. `disclaimer` is non-empty and localized for `es`.
- [ ] care-plan: `speciesName` too short → 400. Valid → `matched: true`, `careProfile` present.
- [ ] daily-note: missing `date` → 400. Valid → `note.length ≤ 280` and `mood` enum. A second identical call hits the cache (spy on the service, called once).
- [ ] weather: missing or invalid lat → 400. Valid → 7 daily entries, valid `kind`. WMO mapping unit-tested (0, 3, 45, 61, 75, 95).
- [ ] geocode: `q` < 2 chars → 400. Valid → `places[]`.
- [ ] search: `q` < 2 chars → 400. Valid → items with valid `kind`.
- [ ] chat: the response has `content-type` `text/event-stream`. Events in order: `start`, ≥1 `delta`, `done`. A message "I watered Fernando" with a summary containing the plant Fernando → a `proposal` event with that plantId and `careType: "water"` before `done`. `done.apiContent` contains a `tool_use` block whose id equals `proposal.toolUseId`. The last turn not being `user` → 400 JSON. Scenario `refusal` → `error` event `REFUSED`, no `done`.
- [ ] `buildMessages` unit test: an assistant `apiContent` with tool_use is followed by a user turn with matching `tool_result` first. A missing toolResult → auto `pending` result. An assistant turn without `apiContent` → a text block.
- [ ] Rate limiter: the 61st AI request within 5 min from the same IP → 429 (test with a lowered limit via config).
- [ ] Live-mode smoke (manual, not in CI): with a real key, run identify on a Monstera photo → `confident`. The refusal path is logged.

### 10.2 Web unit tests (vitest + fake-indexeddb)
- [ ] engine: base 7, plastic, summer, indoor → 6 (7×0.85 = 5.95 → 6). Terracotta + summer → 5 (7×0.85×0.85 = 5.06). Winter multiplier 1.5 → 11 (10.5 rounds to 11; `Math.round`). Balcony with heat 36 °C → ×0.6 applied. Clamps at 0.4×/2.5×. Indoor ignores weather.
- [ ] Rain: an outdoor uncovered water task due tomorrow with 8 mm forecast tomorrow → postponed to tomorrow + max(2, round(i×0.5)), with a `rain` adjustment. A covered balcony → not postponed.
- [ ] Fertilize in winter without `fertilizeInWinter` → paused (`dormancy`), nextDue = first day of spring. Southern hemisphere in July → winter.
- [ ] Done → `nextDue = today + interval`. Skip → `today + round(interval/2)` (≥1). Snooze → today+1. Treatment task with 2 occurrences → after 2 Done, `completed`. The plan completes when all steps are complete.
- [ ] quota: 3 identifies OK and the 4th is blocked for free. Premium is unlimited. The week rolls over on Monday. Chat resets daily. Errors don't consume.
- [ ] gardenSummary: ≤ 60 plants, no coordinates, dueTasks limited to 7 days.
- [ ] chatStream parser: handles events split across chunks, `: ping` comments and multi-line data.
- [ ] milestones: first plant → `first_plant` memory created exactly once.

### 10.3 Web build and e2e
- [ ] `npm run build -w web` passes (`tsc -b` with no errors). `npm run build` at the root builds both.
- [ ] Lighthouse PWA basics: a valid manifest, an SW registered in preview, installable on Android Chrome (manual check).
- [ ] Playwright smoke `web/e2e/smoke.spec.ts` (server in mock mode, mobile viewport):
  1. Fresh context → `/welcome`. Complete onboarding with skips and create a garden "Living room" (indoor). Land on Today with the empty state.
  2. Scan → Identify → upload `fixtures/plant.jpg` → the result shows "Monstera" and a confidence meter → Add to garden → save with nickname "Monty" and last watered "4-7 d".
  3. Garden shows "Monty". Today shows a water task for Monty (due ≤ 2 days, in "Today" or "Coming up").
  4. Plant detail → Care tab → Done on water → the next due date moves forward and history shows 1 log.
  5. Moss tab → send "I watered Monty" → a streamed reply appears → a proposal card appears → Confirm → shows "Logged". Plant history now shows 2 logs.
  6. Scan → Toxicity → upload → the "If ingested" box is visible with an emergency contact.
  7. Settings → language Español → the tab label "Hoy" is visible.
  8. Quota: perform identify 2 more times (3 total) → the 4th attempt navigates to `/premium` showing "Demo". Start free trial → the identify works.
  9. `/demo` renders the sick Monstera diagnosis without a network call to `/api/diagnose` (assert with `page.on("request")`).
- [ ] No console errors during the smoke run (collect `pageerror`, fail on any).

### 10.4 Feature acceptance (manual QA checklist, T5)
- [ ] Every screen in 2.3 has its loading, empty and error states reachable (use the mock scenarios and offline mode).
- [ ] Identify uncertain → hedged wording + photo tip. Not a plant → friendly message. Alternatives are tappable.
- [ ] Diagnose → Add treatment to schedule → tasks appear on Today with treatment labels. The plant's health badge changes. A journal entry is created.
- [ ] Water check "now" on a linked plant → Update schedule → the water task is due today.
- [ ] Light meter works on Android Chrome (camera) and degrades gracefully on desktop without a camera (manual band picker). Calibration persists.
- [ ] Weather: with a location set, an outdoor plant shows a rain or heat reason chip when the mock weather triggers it.
- [ ] Notification fires at the reminder time while the tab is open (set the time to now+1 min). The limitation text is present in onboarding and settings.
- [ ] Chat history persists across reloads. Proposals keep their status. Declined proposals never create logs. Refusal → friendly error bubble.
- [ ] Memories: a milestone celebration shows once. The share card PNG downloads or shares correctly with the Verdia branding and no competitor marks.
- [ ] Export → Delete all → Import restores plants, photos and tasks.
- [ ] Every user-visible string exists in both en.json and es.json (a script or test compares the key sets).
- [ ] No "Bloom" or "Pip" anywhere: `grep -ri "bloom\|\\bpip\\b" verdia/ --exclude-dir=node_modules --exclude=SPEC.md` returns nothing.
- [ ] Accessibility: tab bar and buttons have labels, contrast meets AA for text tokens, and touch targets are ≥ 44 px.

---

## 11. Task breakdown

T2 and T3 start in parallel on day 1. T4 depends on T3's shell, data layer and components, and on the T2 contract (or the T2 mock server). T5 runs last and also reviews continuously.

### T2: Server (owner: backend dev)
1. Scaffold `verdia/` root (workspaces, tsconfig.base, .nvmrc, .env.example, .gitignore, root scripts), then `server/` package, `config.ts`, `app.ts` / `index.ts`, error handling, the validation middleware, the 404 route, health.
2. `schemas/requests.ts`, `schemas/outputs.ts` (JSON plus zod), `schemas/types.ts`, plus `schemas.test.ts`.
3. `lib/postprocess.ts` + tests. `data/emergency.ts`.
4. Mock layer: fixtures (en/es), scenarios, mock latency.
5. Live layer: `anthropic/client.ts`, `structured.ts` (refusal, max_tokens, parse, zod, error mapping), prompts for every endpoint.
6. Routes: identify, diagnose, weed, water-check, toxicity, care-plan, search (+LRU), daily-note (+LRU).
7. Weather and geocode services (Open-Meteo, cache, WMO mapping, mock).
8. Chat: `buildMessages`, SSE helpers, live streaming relay with `propose_care_log` (strict tool, auto choice, proposal events, abort on disconnect, refusal → error), mock chat stream.
9. Rate limiter. Static serving of `web/dist`.
10. The full test suite from 10.1 is green, and the README server section is written.
**Definition of done:** 10.1 all checked. `npm run dev -w server` without a key logs "MOCK mode". With a key, a manual identify works.

### T3: Web core (owner: frontend dev)
1. Scaffold `web/` (Vite React TS, router, i18n en/es with namespaces, tokens and global CSS, Nunito), the PWA manifest + `sw.js` + registration, the Vite proxy.
2. Shell: TabBar, TopBar, routes (lazy), onboarding guard, Toast and Celebration contexts, the `Moss` SVG component (4 moods), EmptyState, ErrorState, Skeleton, Sheet.
3. Data layer: `domain/types.ts`, `api/types.ts` (from spec), IDB schema and repos, the db-changed pub/sub, export/import/delete-all, `SettingsContext` (localStorage, safe parse with defaults).
4. `lib/image.ts` (downscale, thumbnails, base64). `api/client.ts` + `endpoints.ts`.
5. Care engine (`domain/care/*`) + `careService` + unit tests (10.2), the daily engine run, `useTasks`.
6. Onboarding (5 steps, geolocation and geocode, first garden, notification permission), `lib/notifications.ts`.
7. Garden overview, garden form, plant form (incl. care-plan fetch for typed species, default profile), plant detail with the Care, Journal, Info tabs and the Health tab shell, journal entry form with photos.
8. Today: weather chip and forecast sheet (`useWeather` with IDB cache), daily note (`useDailyNote` cached per day + offline fallback), task groups with Done/Skip/Snooze, coming up, empty and all-done states.
9. Settings and Profile (without usage meters if T4 hasn't landed quota yet. Quota module can be T3 if time allows).
**Definition of done:** build passes, unit tests are green, and you can add a plant manually and log care on Today, all working offline (no server needed except weather and daily note, which degrade gracefully).

### T4: Web scan, chat and remaining features (owner: frontend dev #2 or the same dev after T3)
1. `domain/quota.ts` + `useQuota` + QuotaBadge + Paywall mock (8.2) + Profile usage meters.
2. Scan hub, `PhotoCapture` (camera + upload, up to 3), `ScanFlow` (quota check, abort, timeout, error mapping, ScanRecord save), result screens: Identify (→ plant form / wishlist), Diagnose (→ `domain/treatment.ts` creates Diagnosis, TreatmentPlan and tasks; Health tab content), Weed, Water (schedule update and log), Toxicity (with emergency box). Scan history.
3. Light meter (`lib/lightMeter.ts`, screen, calibration, save to plant or garden, suitability list).
4. Demo `/demo` with the static data and asset, plus "add example plant".
5. Moss chat: `gardenSummary.ts`, `chatStream.ts` (SSE parser + tests), threads and messages persistence, streaming UI, stop/abort, ProposalCard confirm/decline → `careService.logCare` (source chat), toolResults on the next turn, trimming rule, photo attach, chat quota, history screen.
6. Search (local + `/api/search`, recent searches), Wishlist, Memories (milestones engine `domain/milestones.ts`, celebration overlay, chapters, share card).
7. The Playwright smoke script (10.3) + `e2e/fixtures/plant.jpg`, run against the mock server.
**Definition of done:** 10.2 and 10.3 green, and every F-feature marked MVP in 1.4 is reachable in the UI.

### T5: QA and hardening (owner: QA / lead)
1. Run 10.1 to 10.3 from a clean clone (`npm ci && npm run build && npm test && npm run e2e`) on Node 22.
2. Run the 10.4 manual checklist on Android Chrome (real device) and iOS Safari (as an installed PWA for notifications) at a 360 px width, in light and dark mode, in en and es.
3. Live-mode spot checks with a real key: one call per endpoint. Verify the hedging below the thresholds, the toxicity safety language (vet/doctor/poison control present), the refusal handling, and that chat never claims "logged" before confirmation.
4. Security pass: no API key in the web bundle (`grep` dist). The markdown renderer escapes HTML. The server never persists request bodies or logs base64 images (log only sizes). CORS is restricted to `WEB_ORIGIN`.
5. Brand pass: no competitor names or assets. Moss art is original. All strings are translated.
6. File bugs against T2/T3/T4 with spec section references. Sign off when every checklist item passes or has an accepted waiver noted in `docs/SPEC.md` §12 (add the section when needed).
