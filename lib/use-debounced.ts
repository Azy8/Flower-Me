"use client";

import { useEffect, useState } from "react";

/** The value, updated only after it stops changing for `ms` — so typing a search doesn't fire a request per key. */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}
