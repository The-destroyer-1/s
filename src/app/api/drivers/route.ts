import { NextRequest, NextResponse } from "next/server";
import { dateValue, isRecord, isUniqueConstraintError, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const driverSelect = {
  id: true,
  fullName: true,
  phone: true,
  idNumber: true,
  employmentDate: true,
  kraPin: true,
  licenceNumber: true,
  licenceExpiry: true,
  kpaNumber: true,
  kpaExpiry: true,
  address: true,
  emergencyContact: true,
  employmentStatus: true,
  assignments: {
    where: { endAt: null },
    select: { truck: { select: { id: true, registration: true } } },
  },
} as const;

export async function GET() {
  try {
    const drivers = await prisma.driver.findMany({
      orderBy: { fullName: "asc" },
      select: driverSelect,
    });
    return NextResponse.json(drivers);
  } catch (error) {
    console.error("Failed to load drivers:", error);
    return NextResponse.json({ error: "Could not load drivers." }, { status: 503 });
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

  const fullName = text(payload.fullName, { required: true, max: 120 });
  const phone = text(payload.phone, { required: true, max: 40 });
  const idNumber = text(payload.idNumber, { required: true, max: 40 });
  const employmentDate = dateValue(payload.employmentDate);
  const licenceNumber = text(payload.licenceNumber, { required: true, max: 60 });
  const licenceExpiry = dateValue(payload.licenceExpiry);
  const employmentStatus = text(payload.employmentStatus, { required: true, max: 30 });

  if (!fullName || !phone || !idNumber || !employmentDate || !licenceNumber || !licenceExpiry ||
      !employmentStatus || !["Active", "On leave", "Inactive"].includes(employmentStatus)) {
    return NextResponse.json(
      { error: "Enter a name, phone, ID, employment date, licence details, and valid status." },
      { status: 400 },
    );
  }
  const kpaNumber = text(payload.kpaNumber, { max: 60 });
  const kpaExpiry = payload.kpaExpiry === "" || payload.kpaExpiry == null
    ? null
    : dateValue(payload.kpaExpiry);
  if (payload.kpaExpiry && !kpaExpiry) {
    return NextResponse.json({ error: "Enter a valid KPA expiry date." }, { status: 400 });
  }

  try {
    const driver = await prisma.driver.create({
      data: {
        fullName,
        phone,
        idNumber,
        employmentDate,
        kraPin: text(payload.kraPin, { max: 40 }),
        licenceNumber,
        licenceExpiry,
        kpaNumber,
        kpaExpiry,
        address: text(payload.address, { max: 300 }),
        emergencyContact: text(payload.emergencyContact, { max: 100 }),
        employmentStatus,
      },
      select: driverSelect,
    });
    return NextResponse.json(driver, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "A driver with that ID or licence number already exists." },
        { status: 409 },
      );
    }
    console.error("Failed to create driver:", error);
    return NextResponse.json({ error: "Could not save this driver." }, { status: 503 });
  }
}
