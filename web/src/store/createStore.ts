import { useSyncExternalStore } from "react";

// A tiny store: components subscribe to one slice, so only they re-render when it changes.
// Selectors must return a stable value (a field of the state), never a freshly built array.
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const subs = new Set<() => void>();
  const get = () => state;
  const set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
  function useSel<R>(selector: (s: T) => R): R {
    return useSyncExternalStore(subscribe, () => selector(state));
  }
  return { get, set, subscribe, useSel };
}
