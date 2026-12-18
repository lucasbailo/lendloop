/**
 * HMAC signing shared by both directions (see docs/ARCHITECTURE.md, "Signature").
 * Each direction has its own secret, so one leak does not open both.
 *
 *   X-LendLoop-Signature = hex(HMAC-SHA256(secret, `${timestamp}.${METHOD}.${path}.${rawBody}`))
 */

export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const SIGNATURE_HEADER = "X-LendLoop-Signature";
/** Requests older or newer than this are refused, so a captured one cannot be replayed later. */
export const MAX_SKEW_SECONDS = 5 * 60;

const encoder = new TextEncoder();

function key(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

function signedText(timestamp: string, method: string, path: string, rawBody: string) {
  return encoder.encode(`${timestamp}.${method.toUpperCase()}.${path}.${rawBody}`);
}

function toHex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  return new Uint8Array(hex.match(/../g)!.map((pair) => parseInt(pair, 16)));
}

/** Signs a request. `timestamp` is Unix time in seconds, as a string. */
export async function sign(secret: string, timestamp: string, method: string, path: string, rawBody: string) {
  const mac = await crypto.subtle.sign("HMAC", await key(secret, "sign"), signedText(timestamp, method, path, rawBody));
  return toHex(mac);
}

/** Headers for a signed request sent now. */
export async function signedHeaders(secret: string, method: string, path: string, rawBody: string, nowMs = Date.now()) {
  const timestamp = String(Math.floor(nowMs / 1000));
  return {
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: await sign(secret, timestamp, method, path, rawBody),
  };
}

/**
 * Checks a request's timestamp first, then its signature over the raw body,
 * before anything parses it. The comparison runs in constant time inside
 * crypto.subtle.verify. Returns only true or false, so a caller cannot learn
 * which check failed.
 */
export async function verify(
  secret: string | undefined,
  request: { method: string; path: string; rawBody: string; timestamp: string | null; signature: string | null },
  nowMs = Date.now(),
): Promise<boolean> {
  if (!secret || !request.timestamp || !request.signature) return false;
  if (!/^\d{1,12}$/.test(request.timestamp)) return false;
  if (Math.abs(nowMs / 1000 - Number(request.timestamp)) > MAX_SKEW_SECONDS) return false;
  const signature = fromHex(request.signature);
  if (signature === null) return false;
  return crypto.subtle.verify(
    "HMAC",
    await key(secret, "verify"),
    signature,
    signedText(request.timestamp, request.method, request.path, request.rawBody),
  );
}
