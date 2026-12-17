import { NextRequest, NextResponse } from "next/server";
import { contactFields, isRecord } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await prisma.supplier.findMany({ orderBy: { name: "asc" } }));
  } catch (error) {
    console.error("Failed to load suppliers:", error);
    return NextResponse.json({ error: "Could not load suppliers." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const data = contactFields(payload);
  if (!data) return NextResponse.json({ error: "Enter a valid supplier name and email address." }, { status: 400 });
  try {
    return NextResponse.json(await prisma.supplier.create({ data }), { status: 201 });
  } catch (error) {
    console.error("Failed to create supplier:", error);
    return NextResponse.json({ error: "Could not save this supplier." }, { status: 503 });
  }
}
