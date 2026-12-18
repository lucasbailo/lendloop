import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { EventType } from "./events";

/** The event payload n8n receives (see docs/ARCHITECTURE.md, "Event payload"). */
export type EventPayload = {
  eventKey: string;
  type: EventType;
  recipient: { name: string; email: string };
  toolName: string;
  startDate: string;
  endDate: string;
};

/** Who each event goes to: the owner hears about requests, the borrower about answers. */
const RECIPIENT: Record<EventType, "owner" | "borrower"> = {
  "loan.requested": "owner",
  "loan.cancelled": "owner",
  "loan.approved": "borrower",
  "loan.declined": "borrower",
  "loan.returned": "borrower",
  "loan.overdue": "borrower",
};

/**
 * Builds a payload when it is sent, so the ledger never stores names or
 * emails. It carries only what the email needs: no description, no role, no
 * other person's email. Null when the loan or its people are gone.
 */
export async function buildPayload(
  ctx: QueryCtx,
  loan: Doc<"loans">,
  type: EventType,
  eventKey: string,
): Promise<EventPayload | null> {
  const recipientId = RECIPIENT[type] === "owner" ? loan.ownerId : loan.borrowerId;
  const [recipient, tool] = await Promise.all([ctx.db.get("users", recipientId), ctx.db.get("tools", loan.toolId)]);
  if (recipient === null || tool === null) return null;
  return {
    eventKey,
    type,
    recipient: { name: recipient.displayName, email: recipient.email },
    toolName: tool.name,
    startDate: loan.startDate,
    endDate: loan.endDate,
  };
}
