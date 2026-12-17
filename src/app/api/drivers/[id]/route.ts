import { NextRequest, NextResponse } from "next/server";
import { dateValue, isRecord, isUniqueConstraintError, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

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

  const fullName = text(payload.fullName, { required: true, max: 120 });
  const phone = text(payload.phone, { required: true, max: 40 });
  const idNumber = text(payload.idNumber, { required: true, max: 40 });
  const employmentDate = dateValue(payload.employmentDate);
  const licenceNumber = text(payload.licenceNumber, { required: true, max: 60 });
  const licenceExpiry = dateValue(payload.licenceExpiry);
  const employmentStatus = text(payload.employmentStatus, { required: true, max: 30 });
  if (!fullName || !phone || !idNumber || !employmentDate || !licenceNumber ||
      !licenceExpiry || !employmentStatus ||
      !["Active", "On leave", "Inactive"].includes(employmentStatus)) {
    return NextResponse.json({ error: "Complete all required driver fields." }, { status: 400 });
  }
  const kpaNumber = text(payload.kpaNumber, { max: 60 });
  const kpaExpiry = payload.kpaExpiry === "" || payload.kpaExpiry == null
    ? null
    : dateValue(payload.kpaExpiry);
  if (payload.kpaExpiry && !kpaExpiry) {
    return NextResponse.json({ error: "Enter a valid KPA expiry date." }, { status: 400 });
  }

  try {
    const driver = await prisma.$transaction(async (tx) => {
      const updated = await tx.driver.update({
        where: { id },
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
      });
      if (employmentStatus !== "Active") {
        await tx.driverAssignment.updateMany({
          where: { driverId: id, endAt: null },
          data: { endAt: new Date() },
        });
      }
      return updated;
    });
    return NextResponse.json(driver);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "A driver with that ID or licence number already exists." },
        { status: 409 },
      );
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Driver record was not found." }, { status: 404 });
    }
    console.error("Failed to update driver:", error);
    return NextResponse.json({ error: "Could not update this driver." }, { status: 503 });
  }
}
