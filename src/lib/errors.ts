import { ConvexError } from "convex/values";
import type { ErrorCode, ErrorData } from "../../convex/lib/errors";

const MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Your session ended. Sign in again to continue.",
  USER_NOT_STORED: "We're still setting up your account. Try again in a moment.",
  MISSING_CLAIM:
    "Your account is missing an email address. Add one in your profile, then sign in again.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find that. It may have been removed.",
  // Replaced by the server's message, which names the field.
  INVALID_INPUT: "Check the form and try again.",
  // Replaced by the server's message, which says the request's current status.
  INVALID_STATE: "Someone acted on this request first. Refresh to see where it stands.",
  DATES_UNAVAILABLE: "Those dates were just taken. Pick another range.",
  TOOL_OVERDUE:
    "This tool is still out on an overdue loan. Mark that loan as returned before approving new requests.",
  REQUEST_EXPIRED:
    "This request's start date has passed. Decline it, and your neighbor can ask again for new dates.",
  DELIVERY_OFF: "Notifications are turned off on this server, so there is nothing to retry. Set N8N_WEBHOOK_URL to turn them on.",
};

/** Codes whose server message is already plain words for this situation. */
const SERVER_WORDED = new Set<ErrorCode>(["INVALID_INPUT", "INVALID_STATE"]);

const FALLBACK = "Something went wrong on our side. Try again in a moment.";

/** Turns a refusal from Convex into plain words for the person using the app. */
export function messageFor(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as Partial<ErrorData> | undefined;
    if (data?.code && SERVER_WORDED.has(data.code) && data.message && data.message !== data.code) {
      return data.message;
    }
    if (data?.code && data.code in MESSAGES) return MESSAGES[data.code];
  }
  return FALLBACK;
}
