import { ConvexError } from "convex/values";

/**
 * Stable error codes. The UI turns each code into plain words, so changing a
 * code is a breaking change for the client.
 */
export type ErrorCode =
  // No valid session.
  | "UNAUTHENTICATED"
  // Signed in, but the user row has not been created yet. The client calls
  // users.store first.
  | "USER_NOT_STORED"
  // The session token lacks a claim LendLoop needs (see docs/ARCHITECTURE.md).
  | "MISSING_CLAIM"
  // Signed in, but not allowed.
  | "FORBIDDEN"
  // Missing, or hidden from this caller.
  | "NOT_FOUND"
  // An argument broke a rule, such as an empty name. `field` names it.
  | "INVALID_INPUT"
  // The loan is not in the status this action needs, such as approving a
  // cancelled request. Usually someone else acted first.
  | "INVALID_STATE"
  // The dates overlap an approved loan of the same tool.
  | "DATES_UNAVAILABLE"
  // The tool has an overdue loan, so no new loan can be approved.
  | "TOOL_OVERDUE"
  // The request's start date has passed, so it can no longer be approved.
  | "REQUEST_EXPIRED"
  // Notification delivery is turned off (N8N_WEBHOOK_URL unset), so a retry would do nothing.
  | "DELIVERY_OFF";

export type ErrorData = { code: ErrorCode; message: string; field?: string };

export function fail(code: ErrorCode, message?: string, extra?: { field?: string }): never {
  const data: ErrorData = { code, message: message ?? code, ...extra };
  throw new ConvexError(data);
}
