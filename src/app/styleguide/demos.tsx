"use client";

import { useState } from "react";
import type { ToolStatus } from "@/components/status-badge";
import { ToolCard } from "@/components/tool-card";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CATEGORIES } from "@/lib/categories";

const CATEGORY_ITEMS = CATEGORIES.map(({ id, label }) => ({ value: id, label }));

export function CategorySelectDemo({ id }: { id: string }) {
  return (
    <Select items={CATEGORY_ITEMS}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Choose a category" />
      </SelectTrigger>
      <SelectContent>
        {CATEGORY_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PendingDemo() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      pending={pending}
      onClick={() => {
        setPending(true);
        setTimeout(() => setPending(false), 1500);
      }}
    >
      {pending ? "Approving…" : "Approve"}
    </Button>
  );
}

const NEXT: Record<ToolStatus, ToolStatus> = {
  available: "on_loan",
  on_loan: "overdue",
  overdue: "available",
};

const ACTION: Record<ToolStatus, string> = {
  available: "Lend it",
  on_loan: "Let it go overdue",
  overdue: "Mark as returned",
};

export function MotionDemo({ today }: { today: string }) {
  const [status, setStatus] = useState<ToolStatus>("available");
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-label="Motion demo"
        className="pegboard grid w-full max-w-md grid-cols-2 gap-x-4 px-4 py-6"
      >
        <li>
          <ToolCard
            name="Cordless drill"
            category="power_tools"
            status={status}
            returnDate={status === "overdue" ? "2026-01-12" : "2026-01-17"}
            today={today}
          />
        </li>
        <li>
          <ToolCard name="Extension ladder" category="ladders" status={status} returnDate="2026-01-17" today={today} />
        </li>
      </ul>
      <div>
        <Button variant="outline" onClick={() => setStatus(NEXT[status])}>
          {ACTION[status]}
        </Button>
      </div>
    </div>
  );
}

export function OverlayDemos() {
  return (
    <div className="flex flex-wrap gap-3">
      <Sheet>
        <SheetTrigger render={<Button />}>List a tool</SheetTrigger>
        <SheetContent className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-heading text-xl">List a tool</SheetTitle>
            <SheetDescription>Neighbors see the name, category, and condition.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-5 px-4">
            <div className="grid gap-2">
              <Label htmlFor="sheet-name">Tool name</Label>
              <Input id="sheet-name" placeholder="Cordless drill" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sheet-category">Category</Label>
              <CategorySelectDemo id="sheet-category" />
            </div>
          </div>
          <SheetFooter className="sm:flex-row sm:justify-end">
            <Button>List tool</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>Decline request</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Decline Ana&apos;s request?</AlertDialogTitle>
            <AlertDialogDescription>
              Ana asked to borrow your cordless drill for Jan 10 – 12. We&apos;ll let Ana know.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep request</AlertDialogCancel>
            <AlertDialogCancel variant="destructive">Decline</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
