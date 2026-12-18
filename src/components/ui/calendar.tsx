"use client";

import { DayPicker, type DayPickerProps } from "react-day-picker";
import "react-day-picker/style.css";
import { cn } from "@/lib/utils";

/**
 * react-day-picker with LendLoop's tokens (see .ll-calendar in globals.css).
 * Day cells are 44px, so every day is a full touch target.
 */
export function Calendar({ className, ...props }: DayPickerProps) {
  return <DayPicker {...props} className={cn("ll-calendar", className)} />;
}
