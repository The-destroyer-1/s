import { Prisma } from "@prisma/client";
import { dateValue, numericValue, text } from "@/lib/api-input";
import { prisma } from "@/lib/prisma";

const cargoTypes = ["Loose cargo", "Container cargo"];
const statuses = ["Pending", "Assigned", "In transit", "Delivered", "Completed", "Cancelled"];

export const tripInclude = {
  client: { select: { id: true, name: true } },
  truck: { select: { id: true, registration: true } },
  trailer: { select: { id: true, registration: true } },
  driver: { select: { id: true, fullName: true } },
  owner: { select: { id: true, name: true } },
} as const;

export function parseTrip(payload: Record<string, unknown>) {
  const consignmentNumber = text(payload.consignmentNumber, { required: true, max: 60 });
  const tripDate = dateValue(payload.tripDate);
  const clientId = text(payload.clientId, { required: true, max: 100 });
  const truckId = text(payload.truckId, { required: true, max: 100 });
  const driverId = text(payload.driverId, { required: true, max: 100 });
  const trailerId = text(payload.trailerId, { max: 100 });
  const startingPoint = text(payload.startingPoint, { required: true, max: 150 });
  const destination = text(payload.destination, { required: true, max: 150 });
  const cargoType = text(payload.cargoType, { required: true, max: 30 });
  const status = text(payload.status, { required: true, max: 30 });
  const distanceProvided = payload.distanceKm !== "" && payload.distanceKm != null;
  const tonnageProvided = payload.tonnage !== "" && payload.tonnage != null;
  const distanceKm = distanceProvided ? numericValue(payload.distanceKm) : null;
  const tonnage = tonnageProvided ? numericValue(payload.tonnage) : null;
  const transportRate = numericValue(payload.transportRate);
  const additionalCharges = numericValue(payload.additionalCharges);
  const cargoDescription = text(payload.cargoDescription, { max: 500 });
  const containerNumber = text(payload.containerNumber, { max: 40 });
  const containerSize = text(payload.containerSize, { max: 30 });
  const containerType = text(payload.containerType, { max: 60 });

  if (!consignmentNumber || !tripDate || !clientId || !truckId || !driverId ||
      !startingPoint || !destination || !cargoType || !cargoTypes.includes(cargoType) ||
      !status || !statuses.includes(status) || transportRate === null ||
      additionalCharges === null || transportRate < 0 || additionalCharges < 0 ||
      transportRate > 9999999999.99 || additionalCharges > 9999999999.99 ||
      (distanceProvided && (distanceKm === null || distanceKm <= 0 || distanceKm > 9999999999.99)) ||
      (tonnageProvided && (tonnage === null || tonnage <= 0 || tonnage > 9999999999.99))) {
    return null;
  }
  if (cargoType === "Container cargo" && (!containerNumber || !containerSize || !containerType)) {
    return null;
  }
  return {
    consignmentNumber,
    tripDate,
    clientId,
    truckId,
    driverId,
    trailerId,
    startingPoint,
    destination,
    distanceKm: distanceKm === null ? null : new Prisma.Decimal(distanceKm.toFixed(2)),
    cargoType,
    cargoDescription,
    tonnage: tonnage === null ? null : new Prisma.Decimal(tonnage.toFixed(2)),
    containerNumber,
    containerSize,
    containerType,
    transportRate: new Prisma.Decimal(transportRate.toFixed(2)),
    additionalCharges: new Prisma.Decimal(additionalCharges.toFixed(2)),
    status,
    deliveryInformation: text(payload.deliveryInformation, { max: 1000 }),
  };
}

export async function validateTripLinks(data: NonNullable<ReturnType<typeof parseTrip>>) {
  const [client, truck, driver, trailer] = await Promise.all([
    prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true } }),
    prisma.truck.findUnique({ where: { id: data.truckId }, select: { id: true, status: true } }),
    prisma.driver.findUnique({ where: { id: data.driverId }, select: { id: true, employmentStatus: true } }),
    data.trailerId
      ? prisma.trailer.findUnique({ where: { id: data.trailerId }, select: { id: true, truckId: true, status: true } })
      : Promise.resolve(null),
  ]);
  if (!client) return "Select an existing client.";
  if (!truck || truck.status !== "Active") return "Select an existing active truck.";
  if (!driver || driver.employmentStatus !== "Active") return "Select an existing active driver.";
  if (data.trailerId && (!trailer || trailer.status !== "Active" || (trailer.truckId && trailer.truckId !== truck.id))) {
    return "Select an available trailer assigned to this truck.";
  }
  return null;
}

