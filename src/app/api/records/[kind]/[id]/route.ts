import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

class DeleteConflict extends Error {}

type Transaction = Prisma.TransactionClient;

async function deleteTrips(tx: Transaction, tripIds: string[]) {
  if (!tripIds.length) return;
  await tx.tripInvoice.deleteMany({ where: { tripId: { in: tripIds } } });
  await tx.trip.deleteMany({ where: { id: { in: tripIds } } });
}

async function deleteIssues(tx: Transaction, issueIds: string[]) {
  if (!issueIds.length) return;
  const issues = await tx.stockIssue.findMany({
    where: { id: { in: issueIds } },
    include: { movements: { select: { lotId: true, quantity: true } } },
  });
  for (const issue of issues) {
    for (const movement of issue.movements) {
      if (movement.lotId && movement.quantity.lessThan(0)) {
        await tx.stockLot.update({
          where: { id: movement.lotId },
          data: { remainingQuantity: { increment: movement.quantity.abs() } },
        });
      }
    }
    await tx.sparePart.update({
      where: { id: issue.sparePartId },
      data: { currentStock: { increment: issue.quantity } },
    });
  }
  await tx.stockMovement.deleteMany({ where: { issueId: { in: issueIds } } });
  await tx.stockIssue.deleteMany({ where: { id: { in: issueIds } } });
}

async function refreshOrders(tx: Transaction, orderIds: string[]) {
  for (const orderId of new Set(orderIds)) {
    const [order, lines, pendingReceipts] = await Promise.all([
      tx.purchaseOrder.findUnique({ where: { id: orderId }, select: { id: true } }),
      tx.purchaseOrderItem.findMany({
        where: { orderId },
        select: { quantityOrdered: true, quantityReceived: true },
      }),
      tx.goodsReceipt.count({ where: { orderId, status: "Pending approval" } }),
    ]);
    if (!order) continue;
    const anyReceived = lines.some((line) => line.quantityReceived.greaterThan(0));
    const allReceived = lines.length > 0 &&
      lines.every((line) => line.quantityReceived.greaterThanOrEqualTo(line.quantityOrdered));
    await tx.purchaseOrder.update({
      where: { id: orderId },
      data: {
        status: pendingReceipts > 0
          ? "Pending approval"
          : allReceived
            ? "Received"
            : anyReceived
              ? "Partially received"
              : "Open",
      },
    });
  }
}

async function deleteReceipts(tx: Transaction, receiptIds: string[]) {
  if (!receiptIds.length) return [];
  const receipts = await tx.goodsReceipt.findMany({
    where: { id: { in: receiptIds } },
    include: { items: { select: { id: true, orderItemId: true, quantity: true } } },
  });
  if (!receipts.length) return [];

  const items = receipts.flatMap((receipt) => receipt.items);
  const itemIds = items.map((item) => item.id);
  const orderIds = receipts.map((receipt) => receipt.orderId);
  const lots = itemIds.length
    ? await tx.stockLot.findMany({
        where: { receiptItemId: { in: itemIds } },
        select: { id: true, sparePartId: true, receivedQuantity: true },
      })
    : [];
  const lotIds = lots.map((lot) => lot.id);
  if (lotIds.length) {
    const issueMovements = await tx.stockMovement.findMany({
      where: { lotId: { in: lotIds }, issueId: { not: null } },
      select: { issueId: true },
    });
    await deleteIssues(tx, [...new Set(issueMovements.flatMap((row) => row.issueId ? [row.issueId] : []))]);
  }

  const stockToRemove = new Map<string, Prisma.Decimal>();
  for (const lot of lots) {
    stockToRemove.set(
      lot.sparePartId,
      (stockToRemove.get(lot.sparePartId) ?? new Prisma.Decimal(0)).plus(lot.receivedQuantity),
    );
  }
  for (const [partId, quantity] of stockToRemove) {
    await tx.sparePart.update({
      where: { id: partId },
      data: { currentStock: { decrement: quantity } },
    });
  }
  if (lotIds.length) {
    await tx.stockMovement.deleteMany({ where: { lotId: { in: lotIds } } });
    await tx.stockLot.deleteMany({ where: { id: { in: lotIds } } });
  }

  const receivedByLine = new Map<string, Prisma.Decimal>();
  for (const item of items) {
    receivedByLine.set(
      item.orderItemId,
      (receivedByLine.get(item.orderItemId) ?? new Prisma.Decimal(0)).plus(item.quantity),
    );
  }
  for (const [orderItemId, quantity] of receivedByLine) {
    await tx.purchaseOrderItem.update({
      where: { id: orderItemId },
      data: { quantityReceived: { decrement: quantity } },
    });
  }

  await tx.goodsReceiptItem.deleteMany({ where: { receiptId: { in: receiptIds } } });
  await tx.goodsReceipt.deleteMany({ where: { id: { in: receiptIds } } });
  await refreshOrders(tx, orderIds);
  return orderIds;
}

async function deletePart(tx: Transaction, partId: string) {
  const orderItems = await tx.purchaseOrderItem.findMany({
    where: { sparePartId: partId },
    select: { id: true, orderId: true },
  });
  const orderItemIds = orderItems.map((item) => item.id);
  const receiptRows = orderItemIds.length
    ? await tx.goodsReceiptItem.findMany({
        where: { orderItemId: { in: orderItemIds } },
        select: { receiptId: true },
      })
    : [];
  const affectedOrderIds = await deleteReceipts(tx, [...new Set(receiptRows.map((row) => row.receiptId))]);

  const issues = await tx.stockIssue.findMany({ where: { sparePartId: partId }, select: { id: true } });
  await deleteIssues(tx, issues.map((issue) => issue.id));

  const ordersToRefresh = [...new Set([...orderItems.map((item) => item.orderId), ...affectedOrderIds])];
  await tx.stockMovement.deleteMany({ where: { sparePartId: partId } });
  await tx.stockLot.deleteMany({ where: { sparePartId: partId } });
  await tx.purchaseOrderItem.deleteMany({ where: { sparePartId: partId } });
  await refreshOrders(tx, ordersToRefresh);
  await tx.purchaseOrder.deleteMany({
    where: { id: { in: ordersToRefresh }, items: { none: {} } },
  });
  await tx.sparePart.delete({ where: { id: partId } });
}

async function deleteSupplier(tx: Transaction, supplierId: string) {
  const [orders, parts] = await Promise.all([
    tx.purchaseOrder.findMany({ where: { supplierId }, select: { id: true } }),
    tx.sparePart.findMany({ where: { supplierId }, select: { id: true } }),
  ]);
  const orderIds = orders.map((order) => order.id);
  const partIds = parts.map((part) => part.id);
  const orderItems = await tx.purchaseOrderItem.findMany({
    where: {
      OR: [
        { orderId: { in: orderIds } },
        { sparePartId: { in: partIds } },
      ],
    },
    select: { id: true, orderId: true },
  });
  const receiptRows = orderItems.length
    ? await tx.goodsReceiptItem.findMany({
        where: { orderItemId: { in: orderItems.map((item) => item.id) } },
        select: { receiptId: true },
      })
    : [];
  const explicitReceipts = orderIds.length
    ? await tx.goodsReceipt.findMany({ where: { orderId: { in: orderIds } }, select: { id: true } })
    : [];
  const affectedOrders = await deleteReceipts(tx, [
    ...new Set([
      ...receiptRows.map((row) => row.receiptId),
      ...explicitReceipts.map((receipt) => receipt.id),
    ]),
  ]);

  if (partIds.length) {
    const issues = await tx.stockIssue.findMany({
      where: { sparePartId: { in: partIds } },
      select: { id: true },
    });
    await deleteIssues(tx, issues.map((issue) => issue.id));
    await tx.stockMovement.deleteMany({ where: { sparePartId: { in: partIds } } });
    await tx.stockLot.deleteMany({ where: { sparePartId: { in: partIds } } });
  }

  const changedOrderIds = [...new Set([
    ...orderIds,
    ...orderItems.map((item) => item.orderId),
    ...affectedOrders,
  ])];
  await tx.purchaseOrderItem.deleteMany({
    where: {
      OR: [
        { orderId: { in: orderIds } },
        { sparePartId: { in: partIds } },
      ],
    },
  });
  const removedOrderIds = [
    ...new Set([
      ...orderIds,
      ...(await tx.purchaseOrder.findMany({
        where: { id: { in: changedOrderIds }, items: { none: {} } },
        select: { id: true },
      })).map((order) => order.id),
    ]),
  ];
  await refreshOrders(tx, changedOrderIds.filter((orderId) => !removedOrderIds.includes(orderId)));
  await tx.purchaseOrder.deleteMany({
    where: {
      OR: [
        { supplierId },
        { id: { in: changedOrderIds }, items: { none: {} } },
      ],
    },
  });
  if (partIds.length) await tx.sparePart.deleteMany({ where: { id: { in: partIds } } });
  await tx.supplier.delete({ where: { id: supplierId } });
}

async function deletePurchaseOrder(tx: Transaction, orderId: string) {
  const receipts = await tx.goodsReceipt.findMany({ where: { orderId }, select: { id: true } });
  await deleteReceipts(tx, receipts.map((receipt) => receipt.id));
  await tx.purchaseOrderItem.deleteMany({ where: { orderId } });
  await tx.purchaseOrder.delete({ where: { id: orderId } });
}

async function deleteRecord(kind: string, id: string) {
  await prisma.$transaction(async (tx) => {
    switch (kind) {
      case "petty-cash":
        await tx.pettyCashEntry.delete({ where: { id } });
        break;
      case "bills":
        await tx.bill.delete({ where: { id } });
        break;
      case "invoices":
        await tx.tripInvoice.delete({ where: { id } });
        break;
      case "trips":
        await tx.trip.findUniqueOrThrow({ where: { id }, select: { id: true } });
        await deleteTrips(tx, [id]);
        break;
      case "drivers": {
        const trips = await tx.trip.findMany({ where: { driverId: id }, select: { id: true } });
        await deleteTrips(tx, trips.map((trip) => trip.id));
        await tx.driverAssignment.deleteMany({ where: { driverId: id } });
        await tx.driver.delete({ where: { id } });
        break;
      }
      case "trucks": {
        const trips = await tx.trip.findMany({ where: { truckId: id }, select: { id: true } });
        await deleteTrips(tx, trips.map((trip) => trip.id));
        const issues = await tx.stockIssue.findMany({ where: { truckId: id }, select: { id: true } });
        await deleteIssues(tx, issues.map((issue) => issue.id));
        const trailer = await tx.trailer.findUnique({ where: { truckId: id }, select: { id: true } });
        if (trailer) {
          const trailerTrips = await tx.trip.findMany({ where: { trailerId: trailer.id }, select: { id: true } });
          await deleteTrips(tx, trailerTrips.map((trip) => trip.id));
        }
        await tx.driverAssignment.deleteMany({ where: { truckId: id } });
        await tx.truckDocument.deleteMany({ where: { truckId: id } });
        await tx.trailer.deleteMany({ where: { truckId: id } });
        await tx.truck.delete({ where: { id } });
        break;
      }
      case "trailers": {
        const trips = await tx.trip.findMany({ where: { trailerId: id }, select: { id: true } });
        await deleteTrips(tx, trips.map((trip) => trip.id));
        await tx.trailer.delete({ where: { id } });
        break;
      }
      case "clients": {
        const trips = await tx.trip.findMany({ where: { clientId: id }, select: { id: true } });
        await deleteTrips(tx, trips.map((trip) => trip.id));
        await tx.client.delete({ where: { id } });
        break;
      }
      case "suppliers":
        await deleteSupplier(tx, id);
        break;
      case "spare-parts":
        await deletePart(tx, id);
        break;
      case "stock-issues":
        await tx.stockIssue.findUniqueOrThrow({ where: { id }, select: { id: true } });
        await deleteIssues(tx, [id]);
        break;
      case "goods-receipts":
        await tx.goodsReceipt.findUniqueOrThrow({ where: { id }, select: { id: true } });
        await deleteReceipts(tx, [id]);
        break;
      case "purchase-orders":
        await deletePurchaseOrder(tx, id);
        break;
      default:
        throw new DeleteConflict("This record type does not support deletion.");
    }
  }, { maxWait: 10000, timeout: 30000 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await context.params;
  if (!id || id.length > 100) {
    return NextResponse.json({ error: "Invalid record ID." }, { status: 400 });
  }
  try {
    await deleteRecord(kind, id);
    return NextResponse.json({ message: "Record and its linked records were deleted." });
  } catch (error) {
    if (error instanceof DeleteConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Record was not found or has already been deleted." }, { status: 404 });
      }
      if (error.code === "P2003") {
        return NextResponse.json({ error: "This record still has linked records and could not be deleted." }, { status: 409 });
      }
    }
    console.error(`Failed to delete ${kind} record:`, error);
    return NextResponse.json({ error: "Could not delete this record." }, { status: 503 });
  }
}
