/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect } from "vitest";
import type { ErrorCode } from "./lib/errors";
import schema from "./schema";

export const modules = import.meta.glob("./**/*.*s");

export function setup() {
  return convexTest(schema, modules);
}

/** Identities as Clerk would issue them, with the claims LendLoop maps. */
export const ana = {
  tokenIdentifier: "https://clerk.test|user_ana",
  subject: "user_ana",
  name: "Ana Souza",
  email: "ana@example.com",
};

export const bruno = {
  tokenIdentifier: "https://clerk.test|user_bruno",
  subject: "user_bruno",
  name: "Bruno",
  email: "bruno@example.com",
};

/** Asserts that a Convex call was refused with a given ConvexError code. */
export async function expectCode(call: Promise<unknown>, code: ErrorCode) {
  await expect(call).rejects.toMatchObject({ data: { code } });
}
