import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const categories = new Set([
  "Diesel",
  "Spare parts",
  "Tyres",
  "Maintenance",
  "Driver expenses",
  "Insurance",
  "Parking & toll",
  "Other cash",
]);
const paymentMethods = new Set(["Cash", "Mobile money", "Card"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET() {
  try {
    const entries = await prisma.pettyCashEntry.findMany({
      where: { owner: { name: "Samih" } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: { owner: { select: { id: true, name: true } } },
    });
    return NextResponse.json(entries);
  } catch (error) {
    console.error("Failed to load petty cash records:", error);
    return NextResponse.json(
      { error: "Could not load petty cash records. Check the database connection." },
      { status: 503 },
    );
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

  const { date, category, payee, amount, paymentMethod, reference, invoiceNumber, description, signedBy, ownerId } = payload;
  if (
    typeof date !== "string" ||
    typeof category !== "string" ||
    typeof payee !== "string" ||
    (typeof amount !== "string" && typeof amount !== "number") ||
    typeof paymentMethod !== "string" ||
    typeof description !== "string" ||
    typeof signedBy !== "string" ||
    typeof ownerId !== "string"
  ) {
    return NextResponse.json({ error: "Complete all required expense fields." }, { status: 400 });
  }

  const parsedDate = new Date(date);
  const parsedAmount = Number(amount);
  const trimmedPayee = payee.trim();
  const trimmedSignedBy = signedBy.trim();
  const trimmedDescription = description.trim();

  if (!Number.isFinite(parsedDate.getTime())) {
    return NextResponse.json({ error: "Enter a valid expense date." }, { status: 400 });
  }
  if (!categories.has(category)) {
    return NextResponse.json({ error: "Choose a valid expense category." }, { status: 400 });
  }
  if (!trimmedPayee || trimmedPayee.length > 100) {
    return NextResponse.json({ error: "A/C to is required and must be 100 characters or fewer." }, { status: 400 });
  }
  if (!trimmedSignedBy || trimmedSignedBy.length > 100) {
    return NextResponse.json({ error: "Signed by is required and must be 100 characters or fewer." }, { status: 400 });
  }
  if (!trimmedDescription || trimmedDescription.length > 500) {
    return NextResponse.json({ error: "Description is required and must be 500 characters or fewer." }, { status: 400 });
  }
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 9999999999.99) {
    return NextResponse.json({ error: "Amount must be greater than zero and within the supported limit." }, { status: 400 });
  }
  if (!paymentMethods.has(paymentMethod)) {
    return NextResponse.json({ error: "Choose a valid payment method." }, { status: 400 });
  }
  if ((reference !== undefined && typeof reference !== "string") ||
      (invoiceNumber !== undefined && typeof invoiceNumber !== "string")) {
    return NextResponse.json({ error: "Reference, invoice number, and description must be text." }, { status: 400 });
  }
  if ((typeof reference === "string" && reference.length > 60) ||
      (typeof invoiceNumber === "string" && invoiceNumber.length > 60) ||
      description.length > 500) {
    return NextResponse.json({ error: "Reference, invoice number, or description exceeds the allowed length." }, { status: 400 });
  }

  try {
    const owner = await prisma.owner.findFirst({
      where: { id: ownerId, name: "Samih" },
      select: { id: true },
    });
    if (!owner) {
      return NextResponse.json({ error: "Only the Samih owner record can be used." }, { status: 400 });
    }

    const entry = await prisma.pettyCashEntry.create({
      data: {
        date: parsedDate,
        category,
        payee: trimmedPayee,
        amount: parsedAmount.toFixed(2),
        paymentMethod,
        reference: typeof reference === "string" ? reference.trim() || null : null,
        invoiceNumber: typeof invoiceNumber === "string" ? invoiceNumber.trim() || null : null,
        description: trimmedDescription,
        signedBy: trimmedSignedBy,
        ownerId: owner.id,
      },
      include: { owner: { select: { id: true, name: true } } },
    });
    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error("Failed to save petty cash expense:", error);
    return NextResponse.json(
      { error: "Could not save this expense. Check the database connection and try again." },
      { status: 503 },
    );
  }
}
