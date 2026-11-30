import { useSyncExternalStore } from "react";
import type { QuotaFeature } from "../domain/types";
import { canUse, readUsage, subscribeUsage, type CanUse } from "../domain/quota";
import { subscribeSettings } from "../state/settingsStore";

function subscribe(cb: () => void) {
  const a = subscribeUsage(cb);
  const b = subscribeSettings(cb);
  return () => {
    a();
    b();
  };
}

let cache = "";
function snapshot(): string {
  const u = readUsage();
  const s = JSON.stringify([u, (["identify", "diagnose", "quickScan", "chat"] as const).map((f) => canUse(f).remaining)]);
  cache = s;
  return cache;
}

/** Reactive quota status for one feature. */
export function useQuota(feature: QuotaFeature): CanUse {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return canUse(feature);
}
