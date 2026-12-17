import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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

export async function GET() {
  try {
    return NextResponse.json(await prisma.sparePart.findMany({
      orderBy: { name: "asc" },
      include,
    }));
  } catch (error) {
    console.error("Failed to load spare parts:", error);
    return NextResponse.json({ error: "Could not load spare parts." }, { status: 503 });
  }
}

function parsePart(payload: Record<string, unknown>) {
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
      purchasePrice > 9999999999.99) return null;
  return {
    code,
    name,
    category,
    description: text(payload.description, { max: 500 }),
    unit,
    minimumStock: minimumStock.toFixed(2),
    currentStock: currentStock.toFixed(2),
    purchasePrice: purchasePrice.toFixed(2),
    supplierId,
  };
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const data = parsePart(payload);
  if (!data) return NextResponse.json({ error: "Enter valid part details and non-negative stock and price values." }, { status: 400 });
  try {
    const part = await prisma.$transaction(async (tx) => {
      const created = await tx.sparePart.create({ data, include });
      const openingQuantity = new Prisma.Decimal(data.currentStock);
      if (openingQuantity.greaterThan(0)) {
        const openingCost = new Prisma.Decimal(data.purchasePrice);
        const lot = await tx.stockLot.create({
          data: {
            sparePartId: created.id,
            receivedAt: created.createdAt,
            receivedQuantity: openingQuantity,
            remainingQuantity: openingQuantity,
            unitCost: openingCost,
          },
        });
        await tx.stockMovement.create({
          data: {
            sparePartId: created.id,
            lotId: lot.id,
            type: "OPENING",
            quantity: openingQuantity,
            unitCost: openingCost,
            movedAt: created.createdAt,
            reference: `OPENING-${created.code}`,
          },
        });
      }
      return created;
    });
    return NextResponse.json(part, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ error: "That spare part code is already registered." }, { status: 409 });
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
      return NextResponse.json({ error: "Select an existing supplier." }, { status: 400 });
    }
    console.error("Failed to create spare part:", error);
    return NextResponse.json({ error: "Could not save this spare part." }, { status: 503 });
  }
}
