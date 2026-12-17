const encoder = new TextEncoder();
export const authCookieName = "salinka_session";
export const sessionDurationSeconds = 7 * 24 * 60 * 60;

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), (character) => character.charCodeAt(0));
}

async function signingKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createSessionToken(secret: string, now = Date.now()) {
  const expiry = String(now + sessionDurationSeconds * 1000);
  const signature = await crypto.subtle.sign("HMAC", await signingKey(secret), encoder.encode(expiry));
  return `${expiry}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret = process.env.APP_SESSION_SECRET,
  now = Date.now(),
) {
  if (!token || !secret) return false;
  const [expiry, encodedSignature, ...extra] = token.split(".");
  const expiresAt = Number(expiry);
  if (
    extra.length > 0 ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    !encodedSignature
  ) {
    return false;
  }

  try {
    return await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(encodedSignature),
      encoder.encode(expiry),
    );
  } catch {
    return false;
  }
}
