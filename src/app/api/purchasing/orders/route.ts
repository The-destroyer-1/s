import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { isRecord, numericValue } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type OrderLineInput = { sparePartId: string; quantity: string; unitPrice: string };

function parseLines(value: unknown): OrderLineInput[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) return null;
  const rows: OrderLineInput[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.sparePartId !== "string") return null;
    const quantity = numericValue(item.quantity);
    const unitPrice = numericValue(item.unitPrice);
    if (!quantity || quantity <= 0 || unitPrice === null || unitPrice < 0 ||
        quantity > 9999999999.99 || unitPrice > 9999999999.99) return null;
    rows.push({
      sparePartId: item.sparePartId,
      quantity: quantity.toFixed(2),
      unitPrice: unitPrice.toFixed(2),
    });
  }
  return rows;
}

export async function GET() {
  try {
    const orders = await prisma.purchaseOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        supplier: { select: { id: true, name: true, address: true } },
        items: { include: { sparePart: { select: { id: true, code: true, name: true, unit: true } } } },
        receipts: { select: { id: true, receiptNumber: true, receivedAt: true, status: true } },
      },
    });
    return NextResponse.json(orders);
  } catch (error) {
    console.error("Failed to load purchase orders:", error);
    return NextResponse.json({ error: "Could not load purchase orders." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload) || typeof payload.supplierId !== "string") {
    return NextResponse.json({ error: "Select a supplier and add at least one item." }, { status: 400 });
  }
  const items = parseLines(payload.items);
  if (!items) return NextResponse.json({ error: "Add valid items with positive quantities and non-negative unit prices." }, { status: 400 });
  try {
    const supplier = await prisma.supplier.findUnique({ where: { id: payload.supplierId }, select: { id: true } });
    if (!supplier) return NextResponse.json({ error: "Select an existing supplier." }, { status: 400 });
    const partIds = [...new Set(items.map((item) => item.sparePartId))];
    if (partIds.length !== items.length) {
      return NextResponse.json({ error: "Each spare part may appear only once per purchase order." }, { status: 400 });
    }
    const order = await prisma.purchaseOrder.create({
      data: {
        orderNumber: `LPO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 8).toUpperCase()}`,
        supplierId: supplier.id,
        items: {
          create: items.map((item) => ({
            sparePartId: item.sparePartId,
            quantityOrdered: new Prisma.Decimal(item.quantity),
            unitPrice: new Prisma.Decimal(item.unitPrice),
          })),
        },
      },
      include: {
        supplier: { select: { id: true, name: true } },
        items: { include: { sparePart: { select: { id: true, code: true, name: true, unit: true } } } },
      },
    });
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("Failed to create purchase order:", error);
    return NextResponse.json({ error: "Could not create this purchase order." }, { status: 503 });
  }
}
