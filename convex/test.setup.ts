/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect } from "vitest";
import { api } from "./_generated/api";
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

export const carla = {
  tokenIdentifier: "https://clerk.test|user_carla",
  subject: "user_carla",
  name: "Carla",
  email: "carla@example.com",
};

type Identity = typeof ana;

/** Signs a neighbor in and creates their user row, as the app does on first load. */
export async function signIn(t: ReturnType<typeof setup>, identity: Identity, role?: "admin") {
  const as = t.withIdentity(identity);
  const { _id } = await as.mutation(api.users.store, {});
  if (role) await t.run((ctx) => ctx.db.patch("users", _id, { role }));
  return { as, userId: _id };
}

/** Asserts that a Convex call was refused with a given ConvexError code. */
export async function expectCode(call: Promise<unknown>, code: ErrorCode) {
  await expect(call).rejects.toMatchObject({ data: { code } });
}
