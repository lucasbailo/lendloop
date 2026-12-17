/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

test("the schema loads in the Convex test runtime", async () => {
  const t = convexTest(schema, modules);
  const identity = await t.run((ctx) => ctx.auth.getUserIdentity());
  expect(identity).toBeNull();
});
