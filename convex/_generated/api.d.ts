/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as crons from "../crons.js";
import type * as delivery from "../delivery.js";
import type * as http from "../http.js";
import type * as lib_activity from "../lib/activity.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_availability from "../lib/availability.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_community from "../lib/community.js";
import type * as lib_delivery from "../lib/delivery.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_events from "../lib/events.js";
import type * as lib_loanRules from "../lib/loanRules.js";
import type * as lib_loans from "../lib/loans.js";
import type * as lib_payload from "../lib/payload.js";
import type * as lib_signature from "../lib/signature.js";
import type * as lib_text from "../lib/text.js";
import type * as lib_today from "../lib/today.js";
import type * as loans from "../loans.js";
import type * as n8n from "../n8n.js";
import type * as seed from "../seed.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  crons: typeof crons;
  delivery: typeof delivery;
  http: typeof http;
  "lib/activity": typeof lib_activity;
  "lib/auth": typeof lib_auth;
  "lib/availability": typeof lib_availability;
  "lib/catalog": typeof lib_catalog;
  "lib/community": typeof lib_community;
  "lib/delivery": typeof lib_delivery;
  "lib/errors": typeof lib_errors;
  "lib/events": typeof lib_events;
  "lib/loanRules": typeof lib_loanRules;
  "lib/loans": typeof lib_loans;
  "lib/payload": typeof lib_payload;
  "lib/signature": typeof lib_signature;
  "lib/text": typeof lib_text;
  "lib/today": typeof lib_today;
  loans: typeof loans;
  n8n: typeof n8n;
  seed: typeof seed;
  tools: typeof tools;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
