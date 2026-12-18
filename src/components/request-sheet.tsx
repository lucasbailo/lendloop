"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { api } from "../../convex/_generated/api";
import { MAX_LOAN_DAYS } from "../../convex/lib/loanRules";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { categoryLabel, conditionLabel } from "@/lib/categories";
import { formatDate, formatDateRange, fromLocalDate, lengthInDays, toLocalDate } from "@/lib/dates";
import { messageFor } from "@/lib/errors";
import { useClientDay } from "@/lib/use-client-day";

export type BoardTool = FunctionReturnType<typeof api.tools.list>["page"][number];

/** Shows a neighbor's tool and lets the viewer ask to borrow it for a date range. */
export function RequestSheet({
  tool,
  onOpenChange,
  onRequested,
}: {
  /** The tool to ask for; the sheet is closed while it is null. */
  tool: BoardTool | null;
  onOpenChange: (open: boolean) => void;
  onRequested: (tool: BoardTool, range: { startDate: string; endDate: string }) => void;
}) {
  return (
    <Sheet open={tool !== null} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {/* Remounts per tool, so each starts with no dates picked. */}
        {tool ? (
          <RequestForm
            key={tool._id}
            tool={tool}
            onDone={(range) => {
              onRequested(tool, range);
              onOpenChange(false);
            }}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function RequestForm({
  tool,
  onDone,
}: {
  tool: BoardTool;
  onDone: (range: { startDate: string; endDate: string }) => void;
}) {
  const day = useClientDay();
  const taken = useQuery(api.loans.takenDates, day ? { day, toolId: tool._id } : "skip");
  const request = useMutation(api.loans.request);
  const [range, setRange] = useState<DateRange | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const takenRanges = (taken ?? []).map((r) => ({ from: toLocalDate(r.startDate), to: toLocalDate(r.endDate) }));
  const startDate = range?.from ? fromLocalDate(range.from) : null;
  const endDate = range?.to ? fromLocalDate(range.to) : startDate;

  async function submit() {
    if (!startDate || !endDate) {
      setError("Pick the first and last day you need it.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await request({ toolId: tool._id, startDate, endDate });
      onDone({ startDate, endDate });
    } catch (e) {
      setError(messageFor(e));
      // Those dates may have just been taken: start the choice over.
      setRange(undefined);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader className="pr-14">
        <SheetTitle className="font-heading text-xl break-words">{tool.name}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-x-1.5">
          <span>Lent by {tool.owner.displayName}</span>
          {tool.owner.trustedLender ? (
            <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
              <ShieldCheckIcon className="size-3.5" aria-hidden />
              Trusted lender
            </span>
          ) : null}
        </SheetDescription>
      </SheetHeader>

      <div className="grid gap-5 px-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Category</dt>
          <dd>{categoryLabel(tool.category)}</dd>
          <dt className="text-muted-foreground">Condition</dt>
          <dd>{conditionLabel(tool.condition)}</dd>
          <dt className="text-muted-foreground">Right now</dt>
          <dd className="flex flex-wrap items-center gap-2">
            <StatusBadge status={tool.status} />
            {tool.returnDate && tool.status === "on_loan" ? (
              <span className="tabular-nums">until {formatDate(tool.returnDate)}</span>
            ) : null}
          </dd>
        </dl>
        {tool.description ? <p className="whitespace-pre-line">{tool.description}</p> : null}
        {tool.status === "overdue" ? (
          <p className="rounded-lg border border-line bg-surface p-3 text-sm">
            This tool is overdue from an earlier loan. You can still ask; {tool.owner.displayName} can approve once
            it is back.
          </p>
        ) : null}

        <fieldset className="grid gap-2">
          <legend className="mb-1 font-heading text-lg font-semibold">When do you need it?</legend>
          {day ? (
            <Calendar
              mode="range"
              selected={range}
              onSelect={(next) => {
                setRange(next);
                setError(null);
              }}
              // Past days and days already lent cannot be picked, and a range
              // that would cross a lent day starts over.
              disabled={[{ before: toLocalDate(day) }, ...takenRanges]}
              excludeDisabled
              max={MAX_LOAN_DAYS}
              modifiers={{ taken: takenRanges }}
              modifiersClassNames={{ taken: "ll-taken" }}
              startMonth={toLocalDate(day)}
              className="mx-auto"
            />
          ) : null}
          <p className="text-sm text-muted-foreground">
            Struck-through days are already lent. You can borrow for up to {MAX_LOAN_DAYS} days.
          </p>
        </fieldset>

        <p aria-live="polite" className="min-h-6 font-medium tabular-nums">
          {startDate && endDate
            ? `${formatDateRange(startDate, endDate)} · ${lengthInDays(startDate, endDate)} ${
                lengthInDays(startDate, endDate) === 1 ? "day" : "days"
              }`
            : ""}
        </p>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <SheetFooter className="sm:flex-row sm:justify-end">
        <Button onClick={submit} pending={pending}>
          {pending ? "Sending…" : "Ask to borrow"}
        </Button>
      </SheetFooter>
    </div>
  );
}
