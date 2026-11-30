// SPEC 7.9: in-app reminders while a tab / installed PWA is open (no background push in the MVP).
import i18n from "../i18n";
import { getDb } from "../db/db";
import { getSettings, updateSettings } from "../state/settingsStore";
import { today as todayFn } from "../domain/dates";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function show(title: string, body: string, tag = "verdia-daily"): Promise<void> {
  const opts: NotificationOptions = { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, opts);
      return;
    }
  } catch {
    /* fall through to the constructor */
  }
  new Notification(title, opts);
}

export async function sendTestNotification(): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  await show("Verdia", i18n.t("notify.test"), "verdia-test");
  return true;
}

/** Counts overdue + due-today active tasks and returns plant names (for the body text). */
async function dueSummary(): Promise<{ count: number; names: string[] }> {
  const db = await getDb();
  const t = todayFn();
  const tasks = (await db.getAll("careTasks")).filter((x) => x.status === "active" && x.nextDue <= t);
  const plants = new Map((await db.getAll("plants")).filter((p) => !p.archivedAt).map((p) => [p.id, p.nickname]));
  const live = tasks.filter((x) => plants.has(x.plantId));
  const names = [...new Set(live.map((x) => plants.get(x.plantId) as string))];
  return { count: live.length, names };
}

export async function checkReminder(now = new Date()): Promise<boolean> {
  const s = getSettings();
  if (!s.notificationsEnabled || !notificationsSupported() || Notification.permission !== "granted") return false;
  const today = todayFn(now);
  if (s.lastNotifiedDate === today) return false;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (hhmm < s.reminderTime) return false;
  const { count, names } = await dueSummary();
  if (count === 0) return false;
  await show("Verdia", i18n.t("notify.body", { count, names: names.slice(0, 3).join(", ") }));
  updateSettings({ lastNotifiedDate: today });
  return true;
}

/** Starts the 60 s interval + visibilitychange listener. Returns a stop function. */
export function initReminders(): () => void {
  const tick = () => void checkReminder().catch(() => undefined);
  const id = window.setInterval(tick, 60_000);
  const onVis = () => {
    if (document.visibilityState === "visible") tick();
  };
  document.addEventListener("visibilitychange", onVis);
  tick();
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onVis);
  };
}

