import { NextRequest, NextResponse } from "next/server";
import { isRecord, isUniqueConstraintError } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";
import { parseTrip, tripInclude, validateTripLinks } from "@/lib/trips";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const trips = await prisma.trip.findMany({
      orderBy: [{ tripDate: "desc" }, { createdAt: "desc" }],
      include: tripInclude,
    });
    return NextResponse.json(trips);
  } catch (error) {
    console.error("Failed to load trips:", error);
    return NextResponse.json({ error: "Could not load trips." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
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
    const truck = await prisma.truck.findUniqueOrThrow({
      where: { id: data.truckId },
      select: { ownerId: true },
    });
    const trip = await prisma.trip.create({
      data: {
        ...data,
        ownerId: truck.ownerId,
        deliveredAt: data.status === "Delivered" || data.status === "Completed" ? new Date() : null,
      },
      include: tripInclude,
    });
    return NextResponse.json(trip, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "That consignment number is already in use." }, { status: 409 });
    }
    console.error("Failed to create trip:", error);
    return NextResponse.json({ error: "Could not save this trip." }, { status: 503 });
  }
}
