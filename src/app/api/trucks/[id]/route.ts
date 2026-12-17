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

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    const truck = await prisma.truck.findUnique({
      where: { id },
      select: {
        id: true,
        registration: true,
        assignments: {
          orderBy: { startAt: "desc" },
          select: {
            id: true,
            startAt: true,
            endAt: true,
            driver: { select: { id: true, fullName: true, idNumber: true } },
          },
        },
      },
    });
    if (!truck) {
      return NextResponse.json({ error: "Truck record was not found." }, { status: 404 });
    }
    return NextResponse.json(truck);
  } catch (error) {
    console.error("Failed to load driver assignment history:", error);
    return NextResponse.json({ error: "Could not load assignment history." }, { status: 503 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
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
  const status = text(payload.status, { required: true, max: 30 });
  const odometerKm = Number(payload.odometerKm);
  const year = payload.year === "" || payload.year == null ? null : Number(payload.year);
  if (!registration || !status || !["Active", "Maintenance", "Inactive"].includes(status) ||
      !Number.isFinite(odometerKm) || odometerKm < 0 ||
      (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1))) {
    return NextResponse.json({ error: "Enter valid truck details." }, { status: 400 });
  }

  const driverId = payload.driverId === "" || payload.driverId == null
    ? null
    : text(payload.driverId, { required: true, max: 100 });
  if (payload.driverId && !driverId) {
    return NextResponse.json({ error: "Invalid driver selection." }, { status: 400 });
  }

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
  const documentTypes = ["Insurance", "COMESA", "Inspection", "Governor"] as const;
  const documents = isRecord(payload.documents) ? payload.documents : null;
  const documentDates = new Map<string, Date | null>();
  if (documents) {
    for (const type of documentTypes) {
      if (!(type in documents)) continue;
      if (documents[type] === "" || documents[type] == null) {
        documentDates.set(type, null);
        continue;
      }
      const expiry = dateValue(documents[type]);
      if (!expiry) {
        return NextResponse.json({ error: `Enter a valid ${type} expiry date.` }, { status: 400 });
      }
      documentDates.set(type, expiry);
    }
  }

  try {
    if (driverId) {
      const driver = await prisma.driver.findUnique({ where: { id: driverId }, select: { id: true, employmentStatus: true } });
      if (!driver || driver.employmentStatus !== "Active") {
        return NextResponse.json({ error: "Select an existing active driver." }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.truck.findUnique({
        where: { id },
        include: { assignments: { where: { endAt: null }, select: { id: true, driverId: true } } },
      });
      if (!current) return null;

      const currentDriver = current.assignments[0];
      if (currentDriver?.driverId !== driverId) {
        if (currentDriver) {
          await tx.driverAssignment.update({
            where: { id: currentDriver.id },
            data: { endAt: new Date() },
          });
        }
        if (driverId) {
          await tx.driverAssignment.create({ data: { truckId: id, driverId } });
        }
      }

      await tx.truck.update({
        where: { id },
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
        },
      });

      if (trailerRegistration && isRecord(trailer)) {
        const trailerStatus = text(trailer.status, { max: 30 }) ?? "Active";
        await tx.trailer.upsert({
          where: { truckId: id },
          update: {
            registration: trailerRegistration,
            type: text(trailer.type, { max: 60 }),
            capacityTonnes: capacity,
            chassisNumber: text(trailer.chassisNumber, { max: 80 }),
            status: trailerStatus,
          },
          create: {
            registration: trailerRegistration,
            type: text(trailer.type, { max: 60 }),
            capacityTonnes: capacity,
            chassisNumber: text(trailer.chassisNumber, { max: 80 }),
            status: trailerStatus,
            truckId: id,
          },
        });
      } else if (trailer === null) {
        await tx.trailer.updateMany({ where: { truckId: id }, data: { truckId: null } });
      }

      for (const [type, expiry] of documentDates) {
        if (!expiry) {
          await tx.truckDocument.deleteMany({ where: { truckId: id, type } });
          continue;
        }
        await tx.truckDocument.upsert({
          where: { truckId_type: { truckId: id, type } },
          update: { expiresAt: expiry },
          create: { truckId: id, type, expiresAt: expiry },
        });
      }

      return tx.truck.findUniqueOrThrow({ where: { id }, include: truckInclude });
    });
    if (!updated) {
      return NextResponse.json({ error: "Truck record was not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "A truck or trailer registration is already in use, or this driver is assigned to another active truck." },
        { status: 409 },
      );
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Truck record was not found." }, { status: 404 });
    }
    console.error("Failed to update truck:", error);
    return NextResponse.json({ error: "Could not update this truck." }, { status: 503 });
  }
}
