import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import { requireAdmin, requireUser } from "./lib/auth";
import { ana, bruno, expectCode, setup } from "./test.setup";
import { displayNameFrom } from "./users";

const countUsers = (t: ReturnType<typeof setup>) =>
  t.run(async (ctx) => (await ctx.db.query("users").collect()).length);

describe("users.store", () => {
  test("creates one plain user on first sign-in", async () => {
    const t = setup();
    const me = await t.withIdentity(ana).mutation(api.users.store, {});
    expect(me).toMatchObject({
      displayName: "Ana Souza",
      email: "ana@example.com",
      role: "user",
      trustedLender: false,
    });
    expect(await countUsers(t)).toBe(1);
  });

  test("creates one row even when called twice", async () => {
    const t = setup();
    const asAna = t.withIdentity(ana);
    const [first, second] = await Promise.all([
      asAna.mutation(api.users.store, {}),
      asAna.mutation(api.users.store, {}),
    ]);
    expect(second._id).toBe(first._id);
    expect(await countUsers(t)).toBe(1);
  });

  test("keeps separate rows for separate people", async () => {
    const t = setup();
    await t.withIdentity(ana).mutation(api.users.store, {});
    await t.withIdentity(bruno).mutation(api.users.store, {});
    expect(await countUsers(t)).toBe(2);
  });

  test("follows a name and email change in Clerk, and keeps the role", async () => {
    const t = setup();
    const { _id } = await t.withIdentity(ana).mutation(api.users.store, {});
    await t.run((ctx) => ctx.db.patch("users", _id, { role: "admin" }));

    const me = await t
      .withIdentity({ ...ana, name: "Ana S.", email: "ANA@new.example.com" })
      .mutation(api.users.store, {});
    expect(me).toMatchObject({ _id, displayName: "Ana S.", email: "ana@new.example.com", role: "admin" });
  });

  test("refuses a caller with no session and creates nothing", async () => {
    const t = setup();
    await expectCode(t.mutation(api.users.store, {}), "UNAUTHENTICATED");
    expect(await countUsers(t)).toBe(0);
  });

  test("refuses a token with no email claim and creates nothing", async () => {
    const t = setup();
    await expectCode(
      t.withIdentity({ ...ana, email: undefined }).mutation(api.users.store, {}),
      "MISSING_CLAIM",
    );
    expect(await countUsers(t)).toBe(0);
  });
});

describe("displayNameFrom", () => {
  test("uses the name claim, trimmed", () => {
    expect(displayNameFrom({ name: "  Ana  " }, "ana@example.com")).toBe("Ana");
  });

  test("falls back to the given name, then the email's local part", () => {
    expect(displayNameFrom({ givenName: "Bia" }, "b@example.com")).toBe("Bia");
    expect(displayNameFrom({ name: "   " }, "carla.dias@example.com")).toBe("carla.dias");
  });

  test("caps the length at 60 characters", () => {
    expect(displayNameFrom({ name: "x".repeat(80) }, "x@example.com")).toHaveLength(60);
  });
});

describe("users.me", () => {
  test("is null for a visitor and before the row exists", async () => {
    const t = setup();
    expect(await t.query(api.users.me, {})).toBeNull();
    expect(await t.withIdentity(ana).query(api.users.me, {})).toBeNull();
  });

  test("returns only the caller's own row", async () => {
    const t = setup();
    await t.withIdentity(ana).mutation(api.users.store, {});
    await t.withIdentity(bruno).mutation(api.users.store, {});
    const me = await t.withIdentity(bruno).query(api.users.me, {});
    expect(me?.email).toBe("bruno@example.com");
    expect(Object.keys(me!).sort()).toEqual(["_id", "displayName", "email", "role", "trustedLender"]);
  });
});

describe("requireUser and requireAdmin", () => {
  test("refuse a caller with no session", async () => {
    const t = setup();
    await expectCode(t.run((ctx) => requireUser(ctx)), "UNAUTHENTICATED");
    await expectCode(t.run((ctx) => requireAdmin(ctx)), "UNAUTHENTICATED");
  });

  test("refuse a signed-in caller whose row was not stored yet", async () => {
    const t = setup();
    await expectCode(t.withIdentity(ana).run((ctx) => requireUser(ctx)), "USER_NOT_STORED");
  });

  test("requireUser returns the caller, requireAdmin refuses a plain user", async () => {
    const t = setup();
    await t.withIdentity(ana).mutation(api.users.store, {});
    const user = await t.withIdentity(ana).run((ctx) => requireUser(ctx));
    expect(user.email).toBe("ana@example.com");
    await expectCode(t.withIdentity(ana).run((ctx) => requireAdmin(ctx)), "FORBIDDEN");
  });

  test("requireAdmin accepts an admin", async () => {
    const t = setup();
    await t.withIdentity(ana).mutation(api.users.store, {});
    await t.mutation(internal.users.promoteToAdmin, { email: "ana@example.com" });
    const admin = await t.withIdentity(ana).run((ctx) => requireAdmin(ctx));
    expect(admin.role).toBe("admin");
  });
});

describe("users.promoteToAdmin", () => {
  test("promotes by email, ignoring case, and can run twice", async () => {
    const t = setup();
    const { _id } = await t.withIdentity(ana).mutation(api.users.store, {});
    await t.mutation(internal.users.promoteToAdmin, { email: " ANA@example.com " });
    const result = await t.mutation(internal.users.promoteToAdmin, { email: "ana@example.com" });
    expect(result.userId).toBe(_id);
    expect((await t.withIdentity(ana).query(api.users.me, {}))?.role).toBe("admin");
  });

  test("refuses an email nobody has signed in with", async () => {
    const t = setup();
    await t.withIdentity(ana).mutation(api.users.store, {});
    await expectCode(
      t.mutation(internal.users.promoteToAdmin, { email: "nobody@example.com" }),
      "NOT_FOUND",
    );
    expect((await t.withIdentity(ana).query(api.users.me, {}))?.role).toBe("user");
  });

  test("is not part of the public API", () => {
    expect("promoteToAdmin" in api.users).toBe(false);
  });
});
