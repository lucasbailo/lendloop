"use client";

import { useSyncExternalStore } from "react";

function localDay(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Notifies once just after the next local midnight, then again each night. */
function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(() => {
      onChange();
      schedule();
    }, nextMidnight.getTime() - now.getTime() + 1000);
  };
  schedule();
  return () => clearTimeout(timer);
}

/**
 * The viewer's current day, "YYYY-MM-DD", updated at local midnight; null
 * while rendering on the server, which cannot know it. Pass it to queries that
 * depend on today, skipping them while it is null: Convex caches query results
 * and would not rerun just because the date changed. The server still decides
 * what today is.
 */
export function useClientDay(): string | null {
  return useSyncExternalStore(subscribe, localDay, () => null);
}
