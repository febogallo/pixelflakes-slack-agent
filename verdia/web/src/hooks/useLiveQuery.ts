import { useCallback, useEffect, useRef, useState } from "react";
import { onDbChanged } from "../db/events";

export interface Live<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  reload: () => void;
}

/** Runs an async DB query and re-runs it whenever any store changes ("db changed" pub/sub). */
export function useLiveQuery<T>(query: () => Promise<T>, deps: ReadonlyArray<unknown> = []): Live<T> {
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({
    data: undefined,
    loading: true,
    error: null,
  });
  const seq = useRef(0);
  const qRef = useRef(query);
  qRef.current = query;

  const run = useCallback(() => {
    const id = ++seq.current;
    qRef
      .current()
      .then((data) => {
        if (id === seq.current) setState({ data, loading: false, error: null });
      })
      .catch((e: unknown) => {
        if (id === seq.current) setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e : new Error(String(e)) }));
      });
  }, []);

  useEffect(() => {
    setState((s) => (s.loading ? s : { ...s, loading: true }));
    run();
    let timer: number | undefined;
    const off = onDbChanged(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run, 20);
    });
    return () => {
      off();
      window.clearTimeout(timer);
      seq.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, ...deps]);

  return { ...state, reload: run };
}
