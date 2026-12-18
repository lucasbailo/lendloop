import { fail } from "./errors";

/**
 * Characters that can disguise text: control characters, the marks that flip
 * text direction, and invisible spaces. The zero-width joiners stay allowed:
 * emoji sequences and some scripts need them.
 */
const DISGUISING = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
const LINE_BREAK = /\r?\n|\t/;

/** Removes disguising characters, for names that come from Clerk rather than a form. */
export function stripDisguising(text: string): string {
  return text.replace(new RegExp(DISGUISING.source, "g"), "").replace(new RegExp(LINE_BREAK.source, "g"), " ");
}

/**
 * Trims a user-supplied string and enforces its length on the server, so a
 * direct API call gets the same limits as the form. Messages are plain words
 * the UI shows as they are. Only multiline fields may contain line breaks.
 */
export function cleanText(
  value: string,
  { field, min = 0, max, multiline = false }: { field: string; min?: number; max: number; multiline?: boolean },
): string {
  const text = value.replace(/\r\n/g, "\n").trim();
  const label = field.charAt(0).toUpperCase() + field.slice(1);
  if (DISGUISING.test(text) || (!multiline && LINE_BREAK.test(text))) {
    fail("INVALID_INPUT", `${label} contains a character that isn't allowed.`, { field });
  }
  if (text.length < min) {
    fail("INVALID_INPUT", min === 1 ? `${label} is required.` : `${label} is too short.`, { field });
  }
  if (text.length > max) {
    fail("INVALID_INPUT", `${label} can be at most ${max} characters.`, { field });
  }
  return text;
}
