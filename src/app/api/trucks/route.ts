import { NextRequest, NextResponse } from "next/server";
import { dateValue, isRecord, isUniqueConstraintError, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const truckInclude = {
  owner: { select: { id: true, name: true } },
  trailer: true,
  documents: true,
  assignments: {
    where: { endAt: null },
    select: {
      id: true,
      startAt: true,
      driver: { select: { id: true, fullName: true, phone: true } },
    },
  },
} as const;

export async function GET() {
  try {
    const trucks = await prisma.truck.findMany({
      orderBy: { registration: "asc" },
      include: truckInclude,
    });
    return NextResponse.json(trucks);
  } catch (error) {
    console.error("Failed to load trucks:", error);
    return NextResponse.json({ error: "Could not load trucks." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const registration = text(payload.registration, { required: true, max: 30 });
  const year = payload.year === "" || payload.year == null ? null : Number(payload.year);
  const odometerKm = payload.odometerKm === "" || payload.odometerKm == null
    ? 0
    : Number(payload.odometerKm);
  const status = text(payload.status, { required: true, max: 30 });
  if (!registration || !status || !["Active", "Maintenance", "Inactive"].includes(status) ||
      (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) ||
      !Number.isFinite(odometerKm) || odometerKm < 0 || odometerKm > 99999999999) {
    return NextResponse.json({ error: "Enter a registration, valid status, year, and odometer reading." }, { status: 400 });
  }

  const driverId = text(payload.driverId, { max: 100 });
  const trailer = payload.trailer;
  if (trailer !== undefined && trailer !== null && !isRecord(trailer)) {
    return NextResponse.json({ error: "Trailer details must be an object." }, { status: 400 });
  }
  const trailerRegistration = isRecord(trailer)
    ? text(trailer.registration, { required: true, max: 30 })
    : null;
  if (isRecord(trailer) && !trailerRegistration) {
    return NextResponse.json({ error: "Enter a valid trailer registration." }, { status: 400 });
  }
  const capacity = isRecord(trailer) && trailer.capacityTonnes != null && trailer.capacityTonnes !== ""
    ? Number(trailer.capacityTonnes)
    : null;
  if (capacity !== null && (!Number.isFinite(capacity) || capacity <= 0 || capacity > 99999999)) {
    return NextResponse.json({ error: "Trailer capacity must be greater than zero." }, { status: 400 });
  }

  try {
    const owner = await prisma.owner.findUnique({ where: { name: "Samih" }, select: { id: true } });
    if (!owner) {
      return NextResponse.json({ error: "Seed the sole owner, Samih, before registering trucks." }, { status: 409 });
    }
    if (driverId) {
      const driver = await prisma.driver.findUnique({ where: { id: driverId }, select: { id: true, employmentStatus: true } });
      if (!driver || driver.employmentStatus !== "Active") {
        return NextResponse.json({ error: "Select an existing active driver." }, { status: 400 });
      }
    }

    const truck = await prisma.$transaction(async (tx) => {
      const created = await tx.truck.create({
        data: {
          registration,
          make: text(payload.make, { max: 60 }),
          model: text(payload.model, { max: 60 }),
          year,
          chassisNumber: text(payload.chassisNumber, { max: 80 }),
          engineNumber: text(payload.engineNumber, { max: 80 }),
          fuelType: text(payload.fuelType, { max: 40 }),
          odometerKm,
          status,
          ownerId: owner.id,
          trailer: trailerRegistration
            ? {
                create: {
                  registration: trailerRegistration,
                  type: isRecord(trailer) ? text(trailer.type, { max: 60 }) : null,
                  capacityTonnes: capacity,
                  chassisNumber: isRecord(trailer) ? text(trailer.chassisNumber, { max: 80 }) : null,
                  status: isRecord(trailer) ? text(trailer.status, { max: 30 }) ?? "Active" : "Active",
                },
              }
            : undefined,
          assignments: driverId ? { create: { driverId } } : undefined,
        },
        include: truckInclude,
      });

      const documents = isRecord(payload.documents) ? payload.documents : {};
      const documentTypes = ["Insurance", "COMESA", "Inspection", "Governor"] as const;
      const rows = documentTypes.flatMap((type) => {
        const expiry = dateValue(documents[type]);
        return expiry ? [{ type, expiresAt: expiry, truckId: created.id }] : [];
      });
      if (rows.length) await tx.truckDocument.createMany({ data: rows });

      return tx.truck.findUniqueOrThrow({ where: { id: created.id }, include: truckInclude });
    });
    return NextResponse.json(truck, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "A truck or trailer registration is already in use, or this driver is assigned to another active truck." },
        { status: 409 },
      );
    }
    console.error("Failed to create truck:", error);
    return NextResponse.json({ error: "Could not save this truck." }, { status: 503 });
  }
}
