import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { dateValue, isRecord, numericValue } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type ReceiptLine = { orderItemId: string; quantity: Prisma.Decimal; unitPrice: Prisma.Decimal };

class ReceiptConflict extends Error {}

function parseItems(value: unknown): ReceiptLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) return null;
  const seen = new Set<string>();
  const lines: ReceiptLine[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.orderItemId !== "string" || seen.has(item.orderItemId)) return null;
    seen.add(item.orderItemId);
    const quantity = numericValue(item.quantity);
    const unitPrice = numericValue(item.unitPrice);
    if (!quantity || quantity <= 0 || unitPrice === null || unitPrice < 0 ||
        quantity > 9999999999.99 || unitPrice > 9999999999.99) return null;
    lines.push({
      orderItemId: item.orderItemId,
      quantity: new Prisma.Decimal(quantity.toFixed(2)),
      unitPrice: new Prisma.Decimal(unitPrice.toFixed(2)),
    });
  }
  return lines;
}

export async function GET() {
  try {
    const receipts = await prisma.goodsReceipt.findMany({
      orderBy: { receivedAt: "desc" },
      include: {
        order: { select: { id: true, orderNumber: true } },
        supplier: { select: { name: true } },
        items: {
          include: {
            orderItem: {
              include: { sparePart: { select: { code: true, name: true, unit: true } } },
            },
          },
        },
      },
    });
    return NextResponse.json(receipts);
  } catch (error) {
    console.error("Failed to load goods receipts:", error);
    return NextResponse.json({ error: "Could not load goods receipts." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload) || typeof payload.orderId !== "string") {
    return NextResponse.json({ error: "Select a purchase order." }, { status: 400 });
  }
  if (payload.confirmed !== true) {
    return NextResponse.json({ error: "Confirm that all goods listed on this GRN were physically received." }, { status: 400 });
  }
  const receivedAt = dateValue(payload.receivedAt);
  const items = parseItems(payload.items);
  if (!receivedAt || !items) {
    return NextResponse.json({ error: "Enter a valid receipt date and at least one valid receipt line." }, { status: 400 });
  }
  try {
    const receipt = await prisma.$transaction(async (tx) => {
      const orderId = payload.orderId as string;
      const order = await tx.purchaseOrder.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new ReceiptConflict("Purchase order was not found.");
      if (order.status === "Received") throw new ReceiptConflict("This purchase order has already been fully received.");

      const receiptNumber = `GRN-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const created = await tx.goodsReceipt.create({
        data: {
          receiptNumber,
          orderId: order.id,
          supplierId: order.supplierId,
          receivedAt,
          status: "Pending approval",
        },
      });

      for (const line of items) {
        const orderItem = order.items.find((candidate) => candidate.id === line.orderItemId);
        if (!orderItem) throw new ReceiptConflict("A receipt line does not belong to this purchase order.");
        const allowed = orderItem.quantityOrdered.minus(line.quantity);
        if (allowed.lessThan(orderItem.quantityReceived)) {
          throw new ReceiptConflict(`Received quantity exceeds the outstanding quantity for purchase-order line ${orderItem.id}.`);
        }
        const changed = await tx.purchaseOrderItem.updateMany({
          where: {
            id: orderItem.id,
            quantityReceived: { lte: allowed },
          },
          data: { quantityReceived: { increment: line.quantity } },
        });
        if (changed.count !== 1) throw new ReceiptConflict("The outstanding quantity changed. Refresh the purchase order and try again.");

        await tx.goodsReceiptItem.create({
          data: {
            receiptId: created.id,
            orderItemId: orderItem.id,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
          },
        });
      }

      await tx.purchaseOrder.update({
        where: { id: order.id },
        data: { status: "Pending approval" },
      });

      return tx.goodsReceipt.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          supplier: { select: { name: true } },
          items: { include: { orderItem: { include: { sparePart: { select: { code: true, name: true } } } } } },
        },
      });
    });
    return NextResponse.json(receipt, { status: 201 });
  } catch (error) {
    if (error instanceof ReceiptConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Failed to record goods receipt:", error);
    return NextResponse.json({ error: "Could not record this goods receipt." }, { status: 503 });
  }
}
