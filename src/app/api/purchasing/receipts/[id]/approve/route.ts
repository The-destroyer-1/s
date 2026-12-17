import { NextRequest, NextResponse } from "next/server";
import { isRecord, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

class ApprovalConflict extends Error {}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }
  const approvedBy = text(payload.approvedBy, { required: true, max: 120 });
  if (!approvedBy) {
    return NextResponse.json({ error: "Enter the approving person's name." }, { status: 400 });
  }

  try {
    const receipt = await prisma.$transaction(async (tx) => {
      const approval = await tx.goodsReceipt.updateMany({
        where: { id, status: "Pending approval" },
        data: { status: "Approved", approvedAt: new Date(), approvedBy },
      });
      if (approval.count !== 1) {
        throw new ApprovalConflict("This goods receipt is not pending approval or has already been processed.");
      }

      const record = await tx.goodsReceipt.findUniqueOrThrow({
        where: { id },
        include: {
          items: {
            include: {
              orderItem: { include: { sparePart: { select: { id: true } } } },
            },
          },
        },
      });

      for (const item of record.items) {
        const partId = item.orderItem.sparePart.id;
        const lot = await tx.stockLot.create({
          data: {
            sparePartId: partId,
            receiptItemId: item.id,
            receivedAt: record.receivedAt,
            receivedQuantity: item.quantity,
            remainingQuantity: item.quantity,
            unitCost: item.unitPrice,
          },
        });
        await tx.stockMovement.create({
          data: {
            sparePartId: partId,
            lotId: lot.id,
            type: "RECEIPT",
            quantity: item.quantity,
            unitCost: item.unitPrice,
            movedAt: record.receivedAt,
            reference: record.receiptNumber,
          },
        });
        await tx.sparePart.update({
          where: { id: partId },
          data: { currentStock: { increment: item.quantity } },
        });
      }

      const lines = await tx.purchaseOrderItem.findMany({
        where: { orderId: record.orderId },
        select: { quantityOrdered: true, quantityReceived: true },
      });
      const allReceived = lines.every((line) => line.quantityReceived.greaterThanOrEqualTo(line.quantityOrdered));
      const anyReceived = lines.some((line) => line.quantityReceived.greaterThan(0));
      const pendingReceipts = await tx.goodsReceipt.count({
        where: { orderId: record.orderId, status: "Pending approval" },
      });
      const status = pendingReceipts > 0
        ? "Pending approval"
        : allReceived
          ? "Received"
          : anyReceived
            ? "Partially received"
            : "Open";
      await tx.purchaseOrder.update({
        where: { id: record.orderId },
        data: { status },
      });

      return tx.goodsReceipt.findUniqueOrThrow({
        where: { id },
        include: {
          order: { select: { orderNumber: true } },
          supplier: { select: { name: true } },
          items: {
            include: {
              orderItem: { include: { sparePart: { select: { code: true, name: true } } } },
            },
          },
        },
      });
    });
    return NextResponse.json(receipt);
  } catch (error) {
    if (error instanceof ApprovalConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Failed to approve goods receipt:", error);
    return NextResponse.json({ error: "Could not approve this goods receipt." }, { status: 503 });
  }
}
