// Tiny pub/sub: any write emits "db changed" so live queries refresh.
type Listener = (store: string) => void;
const listeners = new Set<Listener>();

export function onDbChanged(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let pending = false;
const touched = new Set<string>();
export function emitDbChanged(store: string): void {
  touched.add(store);
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    const stores = Array.from(touched);
    touched.clear();
    for (const s of stores) listeners.forEach((l) => l(s));
  });
}
