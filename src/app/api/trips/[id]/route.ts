import { NextRequest, NextResponse } from "next/server";
import { isRecord, isUniqueConstraintError } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";
import { parseTrip, tripInclude, validateTripLinks } from "@/lib/trips";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const data = parseTrip(payload);
  if (!data) {
    return NextResponse.json(
      { error: "Enter valid trip, cargo, date, and charge details. Container trips need a number, size, and type." },
      { status: 400 },
    );
  }

  try {
    const linkError = await validateTripLinks(data);
    if (linkError) return NextResponse.json({ error: linkError }, { status: 400 });
    const truck = await prisma.truck.findUniqueOrThrow({ where: { id: data.truckId }, select: { ownerId: true } });
    const existing = await prisma.trip.findUnique({ where: { id }, select: { deliveredAt: true } });
    if (!existing) return NextResponse.json({ error: "Trip record was not found." }, { status: 404 });
    const deliveredAt = data.status === "Delivered" || data.status === "Completed"
      ? existing.deliveredAt ?? new Date()
      : existing.deliveredAt;
    const trip = await prisma.trip.update({
      where: { id },
      data: { ...data, ownerId: truck.ownerId, deliveredAt },
      include: tripInclude,
    });
    return NextResponse.json(trip);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "That consignment number is already in use." }, { status: 409 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Trip record was not found." }, { status: 404 });
    }
    console.error("Failed to update trip:", error);
    return NextResponse.json({ error: "Could not update this trip." }, { status: 503 });
  }
}
