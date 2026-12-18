"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, MINUTE);
  return () => clearInterval(timer);
}

// Rounded to the minute, so every render within a minute sees the same value.
const minuteNow = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * The current time, refreshed every minute, for "2 hours ago"; null while
 * rendering on the server, which should not guess the viewer's clock.
 */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, minuteNow, () => null);
}
