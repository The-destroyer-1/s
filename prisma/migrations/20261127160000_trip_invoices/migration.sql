ALTER TABLE "PettyCashEntry" ADD COLUMN "signedBy" TEXT;

CREATE TABLE "TripInvoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "goingAmount" DECIMAL(12,2) NOT NULL,
    "returnAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 16,
    "tripId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripInvoice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TripInvoice_invoiceNumber_key" ON "TripInvoice"("invoiceNumber");
CREATE UNIQUE INDEX "TripInvoice_tripId_key" ON "TripInvoice"("tripId");
CREATE INDEX "TripInvoice_invoiceDate_idx" ON "TripInvoice"("invoiceDate");

ALTER TABLE "TripInvoice" ADD CONSTRAINT "TripInvoice_tripId_fkey"
FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
