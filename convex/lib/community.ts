import { env } from "../_generated/server";
import { todayIn } from "./today";

/**
 * Today in COMMUNITY_TIMEZONE. Computed on the server, never taken from the
 * client. Queries also accept the client's day as an argument only so the
 * cached result refreshes when the date changes.
 */
export function communityToday(): string {
  return todayIn(env.COMMUNITY_TIMEZONE, Date.now());
}
