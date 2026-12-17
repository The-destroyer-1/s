ALTER TABLE "PettyCashEntry"
ADD COLUMN "invoiceNumber" TEXT;

CREATE INDEX "PettyCashEntry_ownerId_invoiceNumber_idx"
ON "PettyCashEntry"("ownerId", "invoiceNumber");
