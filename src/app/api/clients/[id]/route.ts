import { NextRequest, NextResponse } from "next/server";
import { contactFields, isRecord } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const data = contactFields(payload);
  if (!data) return NextResponse.json({ error: "Enter a valid client name and email address." }, { status: 400 });
  try {
    return NextResponse.json(await prisma.client.update({ where: { id }, data }));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Client record was not found." }, { status: 404 });
    }
    console.error("Failed to update client:", error);
    return NextResponse.json({ error: "Could not update this client." }, { status: 503 });
  }
}
