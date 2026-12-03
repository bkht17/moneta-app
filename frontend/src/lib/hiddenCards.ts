import { useCallback, useState } from "react";

const KEY = "moneta.learn.hidden";

/** Read the hidden card ids. Storage can be blocked (private mode), so failures mean "none hidden". */
function read(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function write(ids: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // Hiding still works for this visit; it just isn't remembered.
  }
}

/** Cards a student dismissed. Kept per browser: it is a reading preference, not account data. */
export function useHiddenCards() {
  const [hidden, setHidden] = useState<Set<string>>(read);

  const update = useCallback((change: (next: Set<string>) => void) => {
    setHidden((prev) => {
      const next = new Set(prev);
      change(next);
      write(next);
      return next;
    });
  }, []);

  return {
    hidden,
    hide: (id: string) => update((next) => next.add(id)),
    /** Undo hiding one card (the deck's Back button). */
    show: (id: string) => update((next) => next.delete(id)),
    restoreAll: () => update((next) => next.clear()),
  };
}
