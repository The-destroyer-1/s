import { dateValue, numericValue, text } from "@/lib/api-input";

export function parseInvoiceFields(value: Record<string, unknown>) {
  const invoiceNumber = text(value.invoiceNumber, { required: true, max: 60 });
  const invoiceDate = dateValue(value.invoiceDate);
  const goingAmount = numericValue(value.goingAmount, Number.NaN);
  const returnAmount = numericValue(value.returnAmount);
  const taxRate = numericValue(value.taxRate, 16);

  if (
    !invoiceNumber ||
    !invoiceDate ||
    goingAmount === null ||
    returnAmount === null ||
    taxRate === null ||
    typeof value.isTaxable !== "boolean" ||
    !Number.isFinite(goingAmount) ||
    !Number.isFinite(returnAmount) ||
    !Number.isFinite(taxRate) ||
    goingAmount < 0 ||
    returnAmount < 0 ||
    goingAmount + returnAmount <= 0 ||
    goingAmount > 9_999_999_999.99 ||
    returnAmount > 9_999_999_999.99 ||
    taxRate < 0 ||
    taxRate > 100
  ) {
    return null;
  }

  return {
    invoiceNumber,
    invoiceDate,
    goingAmount: goingAmount.toFixed(2),
    returnAmount: returnAmount.toFixed(2),
    isTaxable: value.isTaxable,
    taxRate: taxRate.toFixed(2),
  };
}

export function describeTripInvoice(trip: {
  containerNumber: string | null;
  cargoDescription: string | null;
  cargoType: string;
  truck: { registration: string };
  startingPoint: string;
  destination: string;
}) {
  const cargo = trip.containerNumber?.trim() || trip.cargoDescription?.trim() || trip.cargoType;
  return `${cargo} · Truck ${trip.truck.registration} · ${trip.startingPoint} to ${trip.destination}`;
}
