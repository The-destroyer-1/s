import { NextRequest, NextResponse } from "next/server";
import { dateValue, isRecord, isUniqueConstraintError, numericValue, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const paymentMethods = new Set(["Cash", "Mobile money", "Bank transfer", "Cheque", "Other"]);

export async function GET() {
  try {
    const bills = await prisma.bill.findMany({
      orderBy: [{ billDate: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(bills);
  } catch (error) {
    console.error("Failed to load bills:", error);
    return NextResponse.json({ error: "Could not load bills." }, { status: 503 });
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

  if (payload.action === "received") {
    const billNumber = text(payload.billNumber, { required: true, max: 60 });
    const billDate = dateValue(payload.billDate);
    const supplierName = text(payload.supplierName, { required: true, max: 120 });
    const description = text(payload.description, { required: true, max: 500 });
    const amount = numericValue(payload.amount, Number.NaN);
    if (
      !billNumber ||
      !billDate ||
      !supplierName ||
      !description ||
      amount === null ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 9_999_999_999.99
    ) {
      return NextResponse.json(
        { error: "Enter the bill number, supplier, date, description, and a valid positive amount." },
        { status: 400 },
      );
    }

    try {
      const bill = await prisma.bill.create({
        data: {
          billNumber,
          billDate,
          supplierName,
          description,
          amount: amount.toFixed(2),
        },
      });
      return NextResponse.json(bill, { status: 201 });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json(
          { error: "That bill number is already recorded for this supplier." },
          { status: 409 },
        );
      }
      console.error("Failed to record received bill:", error);
      return NextResponse.json({ error: "Could not record this bill." }, { status: 503 });
    }
  }

  if (payload.action === "paid") {
    const billId = text(payload.billId, { required: true });
    const paidAt = dateValue(payload.paidAt);
    const paymentMethod = text(payload.paymentMethod, { required: true });
    if (!billId || !paidAt || !paymentMethod || !paymentMethods.has(paymentMethod)) {
      return NextResponse.json(
        { error: "Select an unpaid bill, payment date, and valid payment method." },
        { status: 400 },
      );
    }

    try {
      const updated = await prisma.bill.updateMany({
        where: { id: billId, status: "Received" },
        data: { status: "Paid", paidAt, paymentMethod },
      });
      if (updated.count === 0) {
        const existing = await prisma.bill.findUnique({ where: { id: billId }, select: { status: true } });
        if (!existing) return NextResponse.json({ error: "Bill was not found." }, { status: 404 });
        return NextResponse.json({ error: "This bill has already been paid." }, { status: 409 });
      }
      const bill = await prisma.bill.findUniqueOrThrow({ where: { id: billId } });
      return NextResponse.json(bill);
    } catch (error) {
      console.error("Failed to record bill payment:", error);
      return NextResponse.json({ error: "Could not record payment for this bill." }, { status: 503 });
    }
  }

  return NextResponse.json({ error: "Choose whether this bill was received or paid." }, { status: 400 });
}
