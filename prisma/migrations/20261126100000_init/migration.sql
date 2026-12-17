CREATE TABLE "Owner" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "kraPin" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Owner_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "idNumber" TEXT NOT NULL,
    "employmentDate" TIMESTAMP(3) NOT NULL,
    "kraPin" TEXT,
    "licenceNumber" TEXT NOT NULL,
    "licenceExpiry" TIMESTAMP(3) NOT NULL,
    "kpaNumber" TEXT,
    "kpaExpiry" TIMESTAMP(3),
    "address" TEXT,
    "emergencyContact" TEXT,
    "employmentStatus" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Truck" (
    "id" TEXT NOT NULL,
    "registration" TEXT NOT NULL,
    "make" TEXT,
    "model" TEXT,
    "year" INTEGER,
    "chassisNumber" TEXT,
    "engineNumber" TEXT,
    "fuelType" TEXT,
    "odometerKm" DECIMAL(12,1) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Truck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Trailer" (
    "id" TEXT NOT NULL,
    "registration" TEXT NOT NULL,
    "type" TEXT,
    "capacityTonnes" DECIMAL(10,2),
    "chassisNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "truckId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trailer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DriverAssignment" (
    "id" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endAt" TIMESTAMP(3),

    CONSTRAINT "DriverAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TruckDocument" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "reference" TEXT,
    "truckId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TruckDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "kraPin" TEXT,
    "contactPerson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "kraPin" TEXT,
    "contactPerson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SparePart" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'Piece',
    "minimumStock" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currentStock" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "purchasePrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "supplierId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SparePart_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantityOrdered" DECIMAL(12,2) NOT NULL,
    "quantityReceived" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GoodsReceipt" (
    "id" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending approval',
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GoodsReceiptItem" (
    "id" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "GoodsReceiptItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockLot" (
    "id" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "receiptItemId" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "receivedQuantity" DECIMAL(12,2) NOT NULL,
    "remainingQuantity" DECIMAL(12,2) NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockIssue" (
    "id" TEXT NOT NULL,
    "issueNumber" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "totalCost" DECIMAL(12,2) NOT NULL,
    "receivedBy" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockIssue_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "lotId" TEXT,
    "issueId" TEXT,
    "type" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL,
    "movedAt" TIMESTAMP(3) NOT NULL,
    "reference" TEXT NOT NULL,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PettyCashEntry" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "category" TEXT NOT NULL,
    "payee" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "reference" TEXT,
    "description" TEXT,
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PettyCashEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Owner_name_key" ON "Owner"("name");
CREATE INDEX "PettyCashEntry_date_idx" ON "PettyCashEntry"("date");
CREATE INDEX "PettyCashEntry_ownerId_date_idx" ON "PettyCashEntry"("ownerId", "date");
CREATE UNIQUE INDEX "Driver_idNumber_key" ON "Driver"("idNumber");
CREATE UNIQUE INDEX "Driver_licenceNumber_key" ON "Driver"("licenceNumber");
CREATE INDEX "Driver_fullName_idx" ON "Driver"("fullName");
CREATE INDEX "Driver_licenceExpiry_idx" ON "Driver"("licenceExpiry");
CREATE INDEX "Driver_kpaExpiry_idx" ON "Driver"("kpaExpiry");
CREATE UNIQUE INDEX "Truck_registration_key" ON "Truck"("registration");
CREATE INDEX "Truck_ownerId_idx" ON "Truck"("ownerId");
CREATE UNIQUE INDEX "Trailer_registration_key" ON "Trailer"("registration");
CREATE UNIQUE INDEX "Trailer_truckId_key" ON "Trailer"("truckId");
CREATE INDEX "DriverAssignment_truckId_endAt_idx" ON "DriverAssignment"("truckId", "endAt");
CREATE INDEX "DriverAssignment_driverId_endAt_idx" ON "DriverAssignment"("driverId", "endAt");
CREATE UNIQUE INDEX "DriverAssignment_one_active_truck_idx"
ON "DriverAssignment"("truckId") WHERE "endAt" IS NULL;
CREATE UNIQUE INDEX "DriverAssignment_one_active_driver_idx"
ON "DriverAssignment"("driverId") WHERE "endAt" IS NULL;
CREATE INDEX "TruckDocument_expiresAt_idx" ON "TruckDocument"("expiresAt");
CREATE UNIQUE INDEX "TruckDocument_truckId_type_key" ON "TruckDocument"("truckId", "type");
CREATE INDEX "Supplier_name_idx" ON "Supplier"("name");
CREATE INDEX "Client_name_idx" ON "Client"("name");
CREATE UNIQUE INDEX "SparePart_code_key" ON "SparePart"("code");
CREATE INDEX "SparePart_name_idx" ON "SparePart"("name");
CREATE INDEX "SparePart_category_idx" ON "SparePart"("category");
CREATE INDEX "SparePart_supplierId_idx" ON "SparePart"("supplierId");
CREATE UNIQUE INDEX "PurchaseOrder_orderNumber_key" ON "PurchaseOrder"("orderNumber");
CREATE UNIQUE INDEX "GoodsReceipt_receiptNumber_key" ON "GoodsReceipt"("receiptNumber");
CREATE INDEX "GoodsReceiptItem_orderItemId_idx" ON "GoodsReceiptItem"("orderItemId");
CREATE UNIQUE INDEX "StockLot_receiptItemId_key" ON "StockLot"("receiptItemId");
CREATE INDEX "StockLot_sparePartId_receivedAt_idx" ON "StockLot"("sparePartId", "receivedAt");
CREATE UNIQUE INDEX "StockIssue_issueNumber_key" ON "StockIssue"("issueNumber");
CREATE INDEX "StockMovement_sparePartId_movedAt_idx" ON "StockMovement"("sparePartId", "movedAt");
CREATE INDEX "StockMovement_issueId_idx" ON "StockMovement"("issueId");

ALTER TABLE "PettyCashEntry"
ADD CONSTRAINT "PettyCashEntry_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "Owner"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Truck"
ADD CONSTRAINT "Truck_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "Owner"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Trailer"
ADD CONSTRAINT "Trailer_truckId_fkey"
FOREIGN KEY ("truckId") REFERENCES "Truck"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DriverAssignment"
ADD CONSTRAINT "DriverAssignment_truckId_fkey"
FOREIGN KEY ("truckId") REFERENCES "Truck"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DriverAssignment"
ADD CONSTRAINT "DriverAssignment_driverId_fkey"
FOREIGN KEY ("driverId") REFERENCES "Driver"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TruckDocument"
ADD CONSTRAINT "TruckDocument_truckId_fkey"
FOREIGN KEY ("truckId") REFERENCES "Truck"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SparePart"
ADD CONSTRAINT "SparePart_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PurchaseOrder"
ADD CONSTRAINT "PurchaseOrder_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PurchaseOrderItem"
ADD CONSTRAINT "PurchaseOrderItem_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PurchaseOrderItem"
ADD CONSTRAINT "PurchaseOrderItem_sparePartId_fkey"
FOREIGN KEY ("sparePartId") REFERENCES "SparePart"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GoodsReceipt"
ADD CONSTRAINT "GoodsReceipt_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GoodsReceipt"
ADD CONSTRAINT "GoodsReceipt_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GoodsReceiptItem"
ADD CONSTRAINT "GoodsReceiptItem_receiptId_fkey"
FOREIGN KEY ("receiptId") REFERENCES "GoodsReceipt"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GoodsReceiptItem"
ADD CONSTRAINT "GoodsReceiptItem_orderItemId_fkey"
FOREIGN KEY ("orderItemId") REFERENCES "PurchaseOrderItem"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockLot"
ADD CONSTRAINT "StockLot_sparePartId_fkey"
FOREIGN KEY ("sparePartId") REFERENCES "SparePart"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockLot"
ADD CONSTRAINT "StockLot_receiptItemId_fkey"
FOREIGN KEY ("receiptItemId") REFERENCES "GoodsReceiptItem"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockIssue"
ADD CONSTRAINT "StockIssue_sparePartId_fkey"
FOREIGN KEY ("sparePartId") REFERENCES "SparePart"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockIssue"
ADD CONSTRAINT "StockIssue_truckId_fkey"
FOREIGN KEY ("truckId") REFERENCES "Truck"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockIssue"
ADD CONSTRAINT "StockIssue_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "Owner"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockMovement"
ADD CONSTRAINT "StockMovement_sparePartId_fkey"
FOREIGN KEY ("sparePartId") REFERENCES "SparePart"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockMovement"
ADD CONSTRAINT "StockMovement_lotId_fkey"
FOREIGN KEY ("lotId") REFERENCES "StockLot"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockMovement"
ADD CONSTRAINT "StockMovement_issueId_fkey"
FOREIGN KEY ("issueId") REFERENCES "StockIssue"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
