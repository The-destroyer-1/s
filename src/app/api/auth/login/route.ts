import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authCookieName, createSessionToken, sessionDurationSeconds } from "@/lib/auth";

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("password" in payload) ||
    typeof payload.password !== "string"
  ) {
    return NextResponse.json({ error: "Enter the workspace password." }, { status: 400 });
  }

  const expectedPassword = process.env.APP_PASSWORD;
  const sessionSecret = process.env.APP_SESSION_SECRET;
  if (!expectedPassword || !sessionSecret) {
    console.error("APP_PASSWORD and APP_SESSION_SECRET must be configured.");
    return NextResponse.json({ error: "Password login is not configured on this server." }, { status: 503 });
  }
  if (process.env.NODE_ENV === "production" && expectedPassword === "salinka123") {
    return NextResponse.json(
      { error: "Replace the default workspace password before running in production." },
      { status: 503 },
    );
  }

  const submittedHash = createHash("sha256").update(payload.password).digest();
  const expectedHash = createHash("sha256").update(expectedPassword).digest();
  if (!timingSafeEqual(submittedHash, expectedHash)) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  const token = await createSessionToken(sessionSecret);
  const response = NextResponse.json({ message: "Logged in." });
  response.cookies.set(authCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionDurationSeconds,
  });
  return response;
}
