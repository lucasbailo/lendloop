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
};

const FALLBACK = "Something went wrong on our side. Try again in a moment.";

/** Turns a refusal from Convex into plain words for the person using the app. */
export function messageFor(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as Partial<ErrorData> | undefined;
    if (data?.code === "INVALID_INPUT" && data.message) return data.message;
    if (data?.code && data.code in MESSAGES) return MESSAGES[data.code];
  }
  return FALLBACK;
}
