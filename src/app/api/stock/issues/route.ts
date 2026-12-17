import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { dateValue, isRecord, numericValue, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

class StockConflict extends Error {}

export async function GET() {
  try {
    const issues = await prisma.stockIssue.findMany({
      orderBy: { issuedAt: "desc" },
      take: 200,
      include: {
        sparePart: { select: { code: true, name: true, unit: true } },
        truck: { select: { registration: true } },
        owner: { select: { name: true } },
      },
    });
    return NextResponse.json(issues);
  } catch (error) {
    console.error("Failed to load stock issues:", error);
    return NextResponse.json({ error: "Could not load stock issues." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try { payload = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(payload)) return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  const sparePartId = text(payload.sparePartId, { required: true, max: 100 });
  const truckId = text(payload.truckId, { required: true, max: 100 });
  const receivedBy = text(payload.receivedBy, { required: true, max: 120 });
  const issuedAt = dateValue(payload.issuedAt);
  const quantityValue = numericValue(payload.quantity);
  if (!sparePartId || !truckId || !receivedBy || !issuedAt || !quantityValue ||
      quantityValue <= 0 || quantityValue > 9999999999.99) {
    return NextResponse.json({ error: "Enter a truck, part, issue date, receiver, and positive quantity." }, { status: 400 });
  }
  const quantity = new Prisma.Decimal(quantityValue.toFixed(2));
  const description = text(payload.description, { max: 500 });

  try {
    const issue = await prisma.$transaction(async (tx) => {
      const [part, truck] = await Promise.all([
        tx.sparePart.findUnique({ where: { id: sparePartId }, select: { id: true, currentStock: true } }),
        tx.truck.findUnique({ where: { id: truckId }, select: { id: true, ownerId: true, status: true } }),
      ]);
      if (!part) throw new StockConflict("Select an existing spare part.");
      if (!truck || truck.status !== "Active") throw new StockConflict("Select an existing active truck.");
      if (part.currentStock.lessThan(quantity)) throw new StockConflict("Insufficient recorded stock for this issue.");

      const lots = await tx.stockLot.findMany({
        where: { sparePartId, remainingQuantity: { gt: 0 } },
        orderBy: [{ receivedAt: "asc" }, { id: "asc" }],
      });
      const available = lots.reduce((total, lot) => total.plus(lot.remainingQuantity), new Prisma.Decimal(0));
      if (available.lessThan(quantity)) {
        throw new StockConflict("FIFO stock lots do not cover the available balance. Reconcile opening stock before issuing.");
      }

      const issueNumber = `ISS-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const issueRow = await tx.stockIssue.create({
        data: {
          issueNumber,
          issuedAt,
          sparePartId,
          truckId,
          ownerId: truck.ownerId,
          quantity,
          totalCost: 0,
          receivedBy,
          description,
        },
      });

      let outstanding = quantity;
      let totalCost = new Prisma.Decimal(0);
      for (const lot of lots) {
        if (outstanding.isZero()) break;
        const used = Prisma.Decimal.min(lot.remainingQuantity, outstanding);
        const remaining = lot.remainingQuantity.minus(used);
        const updated = await tx.stockLot.updateMany({
          where: { id: lot.id, remainingQuantity: { gte: used } },
          data: { remainingQuantity: remaining },
        });
        if (updated.count !== 1) throw new StockConflict("Stock changed during issue. Refresh and retry.");
        totalCost = totalCost.plus(used.mul(lot.unitCost));
        outstanding = outstanding.minus(used);
        await tx.stockMovement.create({
          data: {
            sparePartId,
            lotId: lot.id,
            issueId: issueRow.id,
            type: "ISSUE",
            quantity: used.negated(),
            unitCost: lot.unitCost,
            movedAt: issuedAt,
            reference: issueNumber,
          },
        });
      }

      const balanceChanged = await tx.sparePart.updateMany({
        where: { id: sparePartId, currentStock: { gte: quantity } },
        data: { currentStock: { decrement: quantity } },
      });
      if (balanceChanged.count !== 1) throw new StockConflict("Stock balance changed during issue. Refresh and retry.");

      return tx.stockIssue.update({
        where: { id: issueRow.id },
        data: { totalCost },
        include: {
          sparePart: { select: { code: true, name: true, unit: true } },
          truck: { select: { registration: true } },
          owner: { select: { name: true } },
        },
      });
    });
    return NextResponse.json(issue, { status: 201 });
  } catch (error) {
    if (error instanceof StockConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Failed to issue spare parts:", error);
    return NextResponse.json({ error: "Could not issue this spare part." }, { status: 503 });
  }
}
