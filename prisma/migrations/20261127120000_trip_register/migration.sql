CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "consignmentNumber" TEXT NOT NULL,
    "tripDate" TIMESTAMP(3) NOT NULL,
    "clientId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "trailerId" TEXT,
    "driverId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "startingPoint" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "distanceKm" DECIMAL(12,2),
    "cargoType" TEXT NOT NULL,
    "cargoDescription" TEXT,
    "tonnage" DECIMAL(12,2),
    "containerNumber" TEXT,
    "containerSize" TEXT,
    "containerType" TEXT,
    "transportRate" DECIMAL(12,2) NOT NULL,
    "additionalCharges" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "deliveryInformation" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Trip_consignmentNumber_key" ON "Trip"("consignmentNumber");
CREATE INDEX "Trip_tripDate_idx" ON "Trip"("tripDate");
CREATE INDEX "Trip_clientId_tripDate_idx" ON "Trip"("clientId", "tripDate");
CREATE INDEX "Trip_truckId_tripDate_idx" ON "Trip"("truckId", "tripDate");
CREATE INDEX "Trip_driverId_tripDate_idx" ON "Trip"("driverId", "tripDate");
CREATE INDEX "Trip_ownerId_tripDate_idx" ON "Trip"("ownerId", "tripDate");
CREATE INDEX "Trip_status_tripDate_idx" ON "Trip"("status", "tripDate");

ALTER TABLE "Trip"
ADD CONSTRAINT "Trip_clientId_fkey"
FOREIGN KEY ("clientId") REFERENCES "Client"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Trip"
ADD CONSTRAINT "Trip_truckId_fkey"
FOREIGN KEY ("truckId") REFERENCES "Truck"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Trip"
ADD CONSTRAINT "Trip_trailerId_fkey"
FOREIGN KEY ("trailerId") REFERENCES "Trailer"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Trip"
ADD CONSTRAINT "Trip_driverId_fkey"
FOREIGN KEY ("driverId") REFERENCES "Driver"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Trip"
ADD CONSTRAINT "Trip_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "Owner"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
