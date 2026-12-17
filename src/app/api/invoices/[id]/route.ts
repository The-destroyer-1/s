import { NextRequest, NextResponse } from "next/server";
import { isRecord, isUniqueConstraintError, text } from "@/lib/api-input";
import { parseInvoiceFields } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const invoiceTripInclude = {
  trip: {
    select: {
      id: true,
      consignmentNumber: true,
      tripDate: true,
      startingPoint: true,
      destination: true,
      cargoType: true,
      containerNumber: true,
      cargoDescription: true,
      truck: { select: { registration: true } },
      client: { select: { name: true } },
    },
  },
} as const;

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

  const tripId = text(payload.tripId, { required: true });
  const data = parseInvoiceFields(payload);
  if (!tripId || !data) {
    return NextResponse.json({ error: "Enter an invoice number, date, and valid going/return amounts and tax rate." }, { status: 400 });
  }

  try {
    const existing = await prisma.tripInvoice.findUnique({ where: { id }, select: { tripId: true } });
    if (!existing) {
      return NextResponse.json({ error: "Invoice was not found." }, { status: 404 });
    }
    if (existing.tripId !== tripId) {
      return NextResponse.json({ error: "An invoice cannot be moved to another trip." }, { status: 400 });
    }

    const invoice = await prisma.tripInvoice.update({
      where: { id },
      data,
      include: invoiceTripInclude,
    });
    return NextResponse.json(invoice);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "That invoice number is already in use." }, { status: 409 });
    }
    console.error("Failed to update trip invoice:", error);
    return NextResponse.json({ error: "Could not update this invoice." }, { status: 503 });
  }
}
