import { fail } from "./errors";

/**
 * Trims a user-supplied string and enforces its length on the server, so a
 * direct API call gets the same limits as the form. Messages are plain words
 * the UI shows as they are.
 */
export function cleanText(
  value: string,
  { field, min = 0, max }: { field: string; min?: number; max: number },
): string {
  const text = value.trim();
  const label = field.charAt(0).toUpperCase() + field.slice(1);
  if (text.length < min) {
    fail("INVALID_INPUT", min === 1 ? `${label} is required.` : `${label} is too short.`, { field });
  }
  if (text.length > max) {
    fail("INVALID_INPUT", `${label} can be at most ${max} characters.`, { field });
  }
  return text;
}
