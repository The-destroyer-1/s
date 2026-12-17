import { NextRequest, NextResponse } from "next/server";
import { isRecord, isUniqueConstraintError, text } from "@/lib/api-input";
import { describeTripInvoice, parseInvoiceFields } from "@/lib/invoices";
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

export async function GET() {
  try {
    const invoices = await prisma.tripInvoice.findMany({
      orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
      include: invoiceTripInclude,
    });
    return NextResponse.json(invoices);
  } catch (error) {
    console.error("Failed to load trip invoices:", error);
    return NextResponse.json({ error: "Could not load trip invoices." }, { status: 503 });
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

  const tripId = text(payload.tripId, { required: true });
  const data = parseInvoiceFields(payload);
  if (!tripId || !data) {
    return NextResponse.json({ error: "Enter an invoice number, date, and valid going/return amounts and tax rate." }, { status: 400 });
  }

  try {
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        containerNumber: true,
        cargoDescription: true,
        cargoType: true,
        startingPoint: true,
        destination: true,
        truck: { select: { registration: true } },
      },
    });
    if (!trip) {
      return NextResponse.json({ error: "Select an existing trip to invoice." }, { status: 400 });
    }

    const invoice = await prisma.tripInvoice.create({
      data: {
        ...data,
        tripId,
        description: describeTripInvoice(trip),
      },
      include: invoiceTripInclude,
    });
    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "This trip already has an invoice, or that invoice number is already used." }, { status: 409 });
    }
    console.error("Failed to create trip invoice:", error);
    return NextResponse.json({ error: "Could not create this invoice." }, { status: 503 });
  }
}
