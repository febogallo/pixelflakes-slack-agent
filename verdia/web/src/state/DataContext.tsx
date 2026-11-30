import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getDb } from "../db/db";
import { runDailyEngine } from "../domain/care/careService";
import { checkMilestones } from "../domain/milestones";
import { initReminders } from "../lib/notifications";

interface Ctx {
  ready: boolean;
  error: Error | null;
}
const DataCtx = createContext<Ctx>({ ready: false, error: null });

/** Opens IndexedDB, runs the once-a-day engine and milestone checks, starts reminders. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Ctx>({ ready: false, error: null });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await getDb();
        await runDailyEngine().catch(() => undefined);
        await checkMilestones().catch(() => undefined);
        if (alive) setState({ ready: true, error: null });
      } catch (e) {
        if (alive) setState({ ready: false, error: e instanceof Error ? e : new Error(String(e)) });
      }
    })();
    const stopReminders = initReminders();
    // a new local day while the app stays open: rerun the engine
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void runDailyEngine().catch(() => undefined);
        void checkMilestones().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      stopReminders();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <DataCtx.Provider value={state}>{children}</DataCtx.Provider>;
}

export function useDataStatus(): Ctx {
  return useContext(DataCtx);
}
