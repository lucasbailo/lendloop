"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BellOffIcon, CircleCheckIcon, RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { ACTIVITY_LABEL, timeAgo } from "@/lib/activity";
import { formatDateRange } from "@/lib/dates";
import { messageFor } from "@/lib/errors";
import { useNow } from "@/lib/use-now";

type AttentionEvent = FunctionReturnType<typeof api.admin.listEventsNeedingAttention>[number];

/** Notifications that did not go out, and n8n runs that failed. */
export function AdminAutomation() {
  const events = useQuery(api.admin.listEventsNeedingAttention);
  const errors = useQuery(api.admin.listWorkflowErrors);
  const delivery = useQuery(api.admin.deliveryStatus);
  const now = useNow();
  const [announcement, setAnnouncement] = useState("");

  return (
    <div className="grid gap-12">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {delivery?.enabled === false ? (
        <p className="flex items-start gap-2 rounded-lg border border-line bg-surface p-4">
          <BellOffIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-medium">Notifications are off on this deployment.</strong> Loan events are still
            saved and wait here as queued, so nothing is recorded as failed. Set N8N_WEBHOOK_URL to turn them on.
          </span>
        </p>
      ) : null}

      <section aria-labelledby="attention-heading">
        <h2 id="attention-heading" className="text-2xl">
          Notifications that need attention
        </h2>
        <p className="mt-1 max-w-prose text-muted-foreground">
          Failed ones ran out of retries. Waiting ones were saved while notifications were turned off.
          Sending again cannot email anyone twice: n8n claims each notification before it sends.
        </p>
        <div className="mt-4">
          {events === undefined || now === null ? (
            <ListSkeleton rows={2} label="Loading notifications" />
          ) : events.length === 0 ? (
            <EmptyState
              illustration={<CircleCheckIcon />}
              title="Nothing needs attention"
              description="Every notification went out, or is on its way."
            />
          ) : (
            <ul role="list" aria-label="Notifications that need attention">
              {events.map((event) => (
                <AttentionRow key={event._id} event={event} now={now} onRetried={setAnnouncement} />
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="errors-heading">
        <h2 id="errors-heading" className="text-2xl">
          Failed workflow runs
        </h2>
        <p className="mt-1 max-w-prose text-muted-foreground">
          Reported by n8n&apos;s error workflow. Open the run in n8n by its execution number.
        </p>
        <div className="mt-4">
          {errors === undefined || now === null ? (
            <ListSkeleton rows={2} label="Loading workflow errors" />
          ) : errors.length === 0 ? (
            <EmptyState illustration={<CircleCheckIcon />} title="No failed runs" description="n8n has not reported any." />
          ) : (
            <ul role="list" aria-label="Failed workflow runs">
              {errors.map((error) => (
                <li key={error._id} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:gap-6">
                  <div>
                    <p className="font-medium">{error.workflow}</p>
                    <p className="text-sm text-muted-foreground">
                      {error.node ? `At "${error.node}" · ` : ""}Execution {error.executionId}
                    </p>
                  </div>
                  <p className="text-sm break-words">{error.message}</p>
                  <p className="text-sm text-muted-foreground">{timeAgo(error.at, now)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function AttentionRow({
  event,
  now,
  onRetried,
}: {
  event: AttentionEvent;
  now: number;
  onRetried: (text: string) => void;
}) {
  const retry = useMutation(api.admin.retryEvent);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const what = ACTIVITY_LABEL[event.type].what;

  return (
    <li className="grid gap-3 border-b border-line py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto] sm:items-center sm:gap-6">
      <div className="min-w-0">
        <p className="font-medium">{what}</p>
        {event.loan ? (
          <p className="text-sm break-words text-muted-foreground">
            {event.loan.tool} · {event.loan.owner} lends to {event.loan.borrower} ·{" "}
            <span className="tabular-nums">{formatDateRange(event.loan.startDate, event.loan.endDate)}</span>
          </p>
        ) : null}
      </div>
      <div className="min-w-0 text-sm">
        <p className="font-medium">
          {event.status === "failed"
            ? `Failed after ${event.attempts} ${event.attempts === 1 ? "attempt" : "attempts"}`
            : event.status === "claimed"
              ? "Stuck: n8n claimed it and never finished"
              : "Waiting: notifications were off"}
          <span className="font-normal text-muted-foreground"> · {timeAgo(event.at, now)}</span>
        </p>
        {event.lastError ? <p className="break-words text-muted-foreground">{event.lastError}</p> : null}
      </div>
      <div className="grid gap-1 sm:justify-items-end">
        <Button
          variant="outline"
          pending={pending}
          className="w-full sm:w-auto"
          aria-label={`Send again: ${what}${event.loan ? `, ${event.loan.tool}` : ""}`}
          onClick={async () => {
            setPending(true);
            setError(null);
            try {
              await retry({ eventId: event._id });
              onRetried(`Sending again: ${what}.`);
            } catch (e) {
              setError(messageFor(e));
            } finally {
              setPending(false);
            }
          }}
        >
          <RefreshCwIcon aria-hidden />
          {pending ? "Sending…" : "Send again"}
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}
