import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { onMilestone, type MilestoneEvent } from "../domain/milestones";
import { Moss } from "../components/Moss";
import { Confetti } from "../components/Confetti";

interface Ctx {
  celebrate: (e: MilestoneEvent) => void;
}
const CelebrationCtx = createContext<Ctx | null>(null);

/** Global celebration overlay (SPEC 2.1). One overlay at a time; extra milestones queue up. */
export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<MilestoneEvent[]>([]);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const okRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const celebrate = useCallback((e: MilestoneEvent) => setQueue((q) => [...q, e]), []);
  useEffect(() => onMilestone(celebrate), [celebrate]);
  const current = queue[0];
  const open = Boolean(current);
  useEffect(() => {
    if (!open) return;
    // Remember what the user was looking at (e.g. a fresh diagnose result) so closing the overlay returns there.
    const active = document.activeElement;
    returnFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
    okRef.current?.focus();
    return () => {
      const el = returnFocus.current;
      returnFocus.current = null;
      if (el && el.isConnected) el.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    if (current) okRef.current?.focus();
  }, [current]);
  const next = () => setQueue((q) => q.slice(1));
  const value = useMemo(() => ({ celebrate }), [celebrate]);

  return (
    <CelebrationCtx.Provider value={value}>
      {children}
      {current && (
        <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="celebrate-title">
          <Confetti />
          <div className="celebrate__inner">
            <Moss mood="celebrating" size={150} decorative />
            <h2 id="celebrate-title">{current.memory.title}</h2>
            <p>{current.memory.body}</p>
            <div className="stack" style={{ width: "100%", marginTop: 8 }}>
              <button ref={okRef} type="button" className="btn btn--primary btn--block" onClick={next}>
                {t("milestones.nice")}
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() => {
                  const id = current.memory.id;
                  next();
                  navigate(`/memories/${id}`);
                }}
              >
                {t("milestones.share")}
              </button>
            </div>
          </div>
        </div>
      )}
    </CelebrationCtx.Provider>
  );
}

export function useCelebration(): Ctx {
  const c = useContext(CelebrationCtx);
  if (!c) throw new Error("CelebrationProvider missing");
  return c;
}
