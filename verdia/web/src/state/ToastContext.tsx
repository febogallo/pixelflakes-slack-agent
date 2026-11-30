import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

interface ToastItem {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}
interface Ctx {
  toast: (text: string, action?: ToastItem["action"]) => void;
}
const ToastCtx = createContext<Ctx | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const toast = useCallback((text: string, action?: ToastItem["action"]) => {
    const id = ++seq.current;
    setItems((cur) => [...cur.slice(-2), { id, text, action }]);
    window.setTimeout(() => setItems((cur) => cur.filter((t) => t.id !== id)), action ? 6000 : 3200);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.run();
                  setItems((cur) => cur.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast(): Ctx["toast"] {
  const c = useContext(ToastCtx);
  if (!c) throw new Error("ToastProvider missing");
  return c.toast;
}
