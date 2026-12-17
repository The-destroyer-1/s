import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const format = "salinka-erp-backup";
const version = 3;
const maxBackupBytes = 20 * 1024 * 1024;

const tableNames = [
  "owners",
  "pettyCashEntries",
  "drivers",
  "trucks",
  "trailers",
  "driverAssignments",
  "truckDocuments",
  "suppliers",
  "clients",
  "spareParts",
  "trips",
  "tripInvoices",
  "bills",
  "purchaseOrders",
  "purchaseOrderItems",
  "goodsReceipts",
  "goodsReceiptItems",
  "stockLots",
  "stockIssues",
  "stockMovements",
] as const;

type TableName = (typeof tableNames)[number];
type BackupTables = Record<TableName, Record<string, unknown>[]>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateBackup(value: unknown): BackupTables | null {
  if (
    !isRecord(value) ||
    value.format !== format ||
    typeof value.version !== "number" ||
    ![1, 2, version].includes(value.version)
  ) {
    return null;
  }
  if (!isRecord(value.tables)) return null;

  const keys = Object.keys(value.tables);
  const expectedNames = value.version === 1
    ? tableNames.filter((name) => name !== "tripInvoices" && name !== "bills")
    : value.version === 2
      ? tableNames.filter((name) => name !== "bills")
      : tableNames;
  if (keys.length !== expectedNames.length || !expectedNames.every((name) => keys.includes(name))) {
    return null;
  }

  const tables = {} as BackupTables;
  for (const name of tableNames) {
    if (
      (name === "tripInvoices" && value.version === 1) ||
      (name === "bills" && value.version < 3)
    ) {
      tables[name] = [];
      continue;
    }
    const records = value.tables[name];
    if (
      !Array.isArray(records) ||
      !records.every((record) => isRecord(record) && typeof record.id === "string")
    ) {
      return null;
    }
    tables[name] = records;
  }
  return tables;
}

export async function GET() {
  try {
    const [
      owners,
      pettyCashEntries,
      drivers,
      trucks,
      trailers,
      driverAssignments,
      truckDocuments,
      suppliers,
      clients,
      spareParts,
      trips,
      tripInvoices,
      bills,
      purchaseOrders,
      purchaseOrderItems,
      goodsReceipts,
      goodsReceiptItems,
      stockLots,
      stockIssues,
      stockMovements,
    ] = await Promise.all([
      prisma.owner.findMany(),
      prisma.pettyCashEntry.findMany(),
      prisma.driver.findMany(),
      prisma.truck.findMany(),
      prisma.trailer.findMany(),
      prisma.driverAssignment.findMany(),
      prisma.truckDocument.findMany(),
      prisma.supplier.findMany(),
      prisma.client.findMany(),
      prisma.sparePart.findMany(),
      prisma.trip.findMany(),
      prisma.tripInvoice.findMany(),
      prisma.bill.findMany(),
      prisma.purchaseOrder.findMany(),
      prisma.purchaseOrderItem.findMany(),
      prisma.goodsReceipt.findMany(),
      prisma.goodsReceiptItem.findMany(),
      prisma.stockLot.findMany(),
      prisma.stockIssue.findMany(),
      prisma.stockMovement.findMany(),
    ]);

    return NextResponse.json(
      {
        format,
        version,
        createdAt: new Date().toISOString(),
        tables: {
          owners,
          pettyCashEntries,
          drivers,
          trucks,
          trailers,
          driverAssignments,
          truckDocuments,
          suppliers,
          clients,
          spareParts,
          trips,
          tripInvoices,
          bills,
          purchaseOrders,
          purchaseOrderItems,
          goodsReceipts,
          goodsReceiptItems,
          stockLots,
          stockIssues,
          stockMovements,
        },
      },
      {
        headers: {
          "Content-Disposition": `attachment; filename="salinka-backup-${new Date().toISOString().slice(0, 10)}.json"`,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("Failed to export database backup:", error);
    return NextResponse.json(
      { error: "Could not export the database. Check the database connection and try again." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBackupBytes) {
    return NextResponse.json({ error: "Backup files must be 20 MB or smaller." }, { status: 413 });
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch (error) {
    console.error("Failed to read database backup upload:", error);
    return NextResponse.json({ error: "Could not read the backup file." }, { status: 400 });
  }

  if (new TextEncoder().encode(rawBody).byteLength > maxBackupBytes) {
    return NextResponse.json({ error: "Backup files must be 20 MB or smaller." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "The selected file is not valid JSON." }, { status: 400 });
  }

  if (!isRecord(payload) || payload.replaceExisting !== true) {
    return NextResponse.json(
      { error: "Confirm that you want to replace the current database before restoring." },
      { status: 400 },
    );
  }

  const tables = validateBackup(payload);
  if (!tables) {
    return NextResponse.json(
      { error: "This is not a supported Salinka backup file or it is missing required tables." },
      { status: 400 },
    );
  }

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.tripInvoice.deleteMany();
      await transaction.bill.deleteMany();
      await transaction.stockMovement.deleteMany();
      await transaction.stockIssue.deleteMany();
      await transaction.stockLot.deleteMany();
      await transaction.goodsReceiptItem.deleteMany();
      await transaction.goodsReceipt.deleteMany();
      await transaction.purchaseOrderItem.deleteMany();
      await transaction.purchaseOrder.deleteMany();
      await transaction.trip.deleteMany();
      await transaction.driverAssignment.deleteMany();
      await transaction.truckDocument.deleteMany();
      await transaction.trailer.deleteMany();
      await transaction.pettyCashEntry.deleteMany();
      await transaction.sparePart.deleteMany();
      await transaction.client.deleteMany();
      await transaction.supplier.deleteMany();
      await transaction.truck.deleteMany();
      await transaction.driver.deleteMany();
      await transaction.owner.deleteMany();

      await transaction.owner.createMany({ data: tables.owners as Prisma.OwnerCreateManyInput[] });
      await transaction.driver.createMany({ data: tables.drivers as Prisma.DriverCreateManyInput[] });
      await transaction.supplier.createMany({ data: tables.suppliers as Prisma.SupplierCreateManyInput[] });
      await transaction.client.createMany({ data: tables.clients as Prisma.ClientCreateManyInput[] });
      await transaction.truck.createMany({ data: tables.trucks as Prisma.TruckCreateManyInput[] });
      await transaction.trailer.createMany({ data: tables.trailers as Prisma.TrailerCreateManyInput[] });
      await transaction.driverAssignment.createMany({ data: tables.driverAssignments as Prisma.DriverAssignmentCreateManyInput[] });
      await transaction.truckDocument.createMany({ data: tables.truckDocuments as Prisma.TruckDocumentCreateManyInput[] });
      await transaction.pettyCashEntry.createMany({ data: tables.pettyCashEntries as Prisma.PettyCashEntryCreateManyInput[] });
      await transaction.sparePart.createMany({ data: tables.spareParts as Prisma.SparePartCreateManyInput[] });
      await transaction.purchaseOrder.createMany({ data: tables.purchaseOrders as Prisma.PurchaseOrderCreateManyInput[] });
      await transaction.trip.createMany({ data: tables.trips as Prisma.TripCreateManyInput[] });
      await transaction.tripInvoice.createMany({ data: tables.tripInvoices as Prisma.TripInvoiceCreateManyInput[] });
      await transaction.bill.createMany({ data: tables.bills as Prisma.BillCreateManyInput[] });
      await transaction.purchaseOrderItem.createMany({ data: tables.purchaseOrderItems as Prisma.PurchaseOrderItemCreateManyInput[] });
      await transaction.goodsReceipt.createMany({ data: tables.goodsReceipts as Prisma.GoodsReceiptCreateManyInput[] });
      await transaction.goodsReceiptItem.createMany({ data: tables.goodsReceiptItems as Prisma.GoodsReceiptItemCreateManyInput[] });
      await transaction.stockLot.createMany({ data: tables.stockLots as Prisma.StockLotCreateManyInput[] });
      await transaction.stockIssue.createMany({ data: tables.stockIssues as Prisma.StockIssueCreateManyInput[] });
      await transaction.stockMovement.createMany({ data: tables.stockMovements as Prisma.StockMovementCreateManyInput[] });
    }, { timeout: 60_000 });

    return NextResponse.json({ message: "Database restored successfully." });
  } catch (error) {
    console.error("Failed to import database backup:", error);
    return NextResponse.json(
      { error: "Restore failed. Your existing database was left unchanged; check the backup and try again." },
      { status: 400 },
    );
  }
}
