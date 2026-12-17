import { NextRequest, NextResponse } from "next/server";
import { isRecord, isUniqueConstraintError, numericValue, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const categories = [
  "Lubricants",
  "Engine and cooling",
  "Steering and suspension",
  "Brake system",
  "Transmission and clutch",
  "Body parts",
  "Electrical",
  "Miscellaneous",
];
const include = { supplier: { select: { id: true, name: true } } } as const;

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const code = text(payload.code, { required: true, max: 40 });
  const name = text(payload.name, { required: true, max: 120 });
  const category = text(payload.category, { required: true, max: 60 });
  const unit = text(payload.unit, { required: true, max: 30 });
  const minimumStock = numericValue(payload.minimumStock);
  const currentStock = numericValue(payload.currentStock);
  const purchasePrice = numericValue(payload.purchasePrice);
  const supplierId = text(payload.supplierId, { max: 100 });
  if (!code || !name || !category || !categories.includes(category) || !unit ||
      minimumStock === null || currentStock === null || purchasePrice === null ||
      minimumStock < 0 || currentStock < 0 || purchasePrice < 0 ||
      minimumStock > 9999999999.99 || currentStock > 9999999999.99 ||
      purchasePrice > 9999999999.99) {
    return NextResponse.json({ error: "Enter valid part details and non-negative stock and price values." }, { status: 400 });
  }
  try {
    return NextResponse.json(await prisma.sparePart.update({
      where: { id },
      data: {
        code,
        name,
        category,
        description: text(payload.description, { max: 500 }),
        unit,
        minimumStock: minimumStock.toFixed(2),
        purchasePrice: purchasePrice.toFixed(2),
        supplierId,
      },
      include,
    }));
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ error: "That spare part code is already registered." }, { status: 409 });
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Spare part was not found." }, { status: 404 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
      return NextResponse.json({ error: "Select an existing supplier." }, { status: 400 });
    }
    console.error("Failed to update spare part:", error);
    return NextResponse.json({ error: "Could not update this spare part." }, { status: 503 });
  }
}
