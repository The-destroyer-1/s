import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" });

type ReportSection = {
  id: string;
  title: string;
  columns: string[];
  rows: string[][];
};

const reportTypes = [
  "all",
  "petty-cash",
  "trip-invoices",
  "bills",
  "trips",
  "fleet",
  "stock-issues",
] as const;

function date(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("en-KE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(value)
    : "—";
}

function amount(value: { toString(): string }) {
  return currency.format(Number(value.toString()));
}

async function pettyCash(): Promise<ReportSection> {
  const entries = await prisma.pettyCashEntry.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: { owner: { select: { name: true } } },
  });
  return {
    id: "petty-cash",
    title: "Petty cash",
    columns: ["Date", "A/C to", "Description", "Amount", "Signed by", "Owner"],
    rows: entries.map((entry) => [
      date(entry.date),
      entry.payee,
      entry.description ?? "—",
      amount(entry.amount),
      entry.signedBy ?? "—",
      entry.owner.name,
    ]),
  };
}

async function tripInvoices(): Promise<ReportSection> {
  const invoices = await prisma.tripInvoice.findMany({
    orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
    include: {
      trip: {
        select: {
          consignmentNumber: true,
          startingPoint: true,
          destination: true,
          truck: { select: { registration: true } },
          client: { select: { name: true } },
        },
      },
    },
  });
  return {
    id: "trip-invoices",
    title: "Trip invoices",
    columns: ["Date / invoice", "Trip", "Client", "Description", "Going", "Return", "Tax", "Total"],
    rows: invoices.map((invoice) => {
      const base = Number(invoice.goingAmount) + Number(invoice.returnAmount);
      const tax = invoice.isTaxable ? base * Number(invoice.taxRate) / 100 : 0;
      return [
        `${date(invoice.invoiceDate)} · ${invoice.invoiceNumber}`,
        invoice.trip.consignmentNumber,
        invoice.trip.client.name,
        invoice.description,
        amount(invoice.goingAmount),
        amount(invoice.returnAmount),
        invoice.isTaxable ? `${invoice.taxRate}% · ${currency.format(tax)}` : "Non-taxable",
        currency.format(base + tax),
      ];
    }),
  };
}

async function bills(): Promise<ReportSection> {
  const rows = await prisma.bill.findMany({ orderBy: [{ billDate: "desc" }, { createdAt: "desc" }] });
  return {
    id: "bills",
    title: "Supplier bills",
    columns: ["Invoice / date", "Supplier", "Description", "Amount", "Status", "Paid date / method"],
    rows: rows.map((bill) => [
      `${date(bill.billDate)} · ${bill.billNumber}`,
      bill.supplierName,
      bill.description,
      amount(bill.amount),
      bill.status,
      bill.paidAt ? `${date(bill.paidAt)} · ${bill.paymentMethod ?? "—"}` : "—",
    ]),
  };
}

async function trips(): Promise<ReportSection> {
  const rows = await prisma.trip.findMany({
    orderBy: [{ tripDate: "desc" }, { createdAt: "desc" }],
    include: {
      client: { select: { name: true } },
      truck: { select: { registration: true } },
      driver: { select: { fullName: true } },
    },
  });
  return {
    id: "trips",
    title: "Trips",
    columns: ["Date / consignment", "Client", "Route", "Truck", "Driver", "Charges", "Status"],
    rows: rows.map((trip) => [
      `${date(trip.tripDate)} · ${trip.consignmentNumber}`,
      trip.client.name,
      `${trip.startingPoint} to ${trip.destination}`,
      trip.truck.registration,
      trip.driver.fullName,
      currency.format(Number(trip.transportRate) + Number(trip.additionalCharges)),
      trip.status,
    ]),
  };
}

async function fleet(): Promise<ReportSection> {
  const [trucks, trailers] = await Promise.all([
    prisma.truck.findMany({
      orderBy: { registration: "asc" },
      include: { owner: { select: { name: true } } },
    }),
    prisma.trailer.findMany({
      orderBy: { registration: "asc" },
      include: { truck: { select: { registration: true } } },
    }),
  ]);
  return {
    id: "fleet",
    title: "Fleet",
    columns: ["Type", "Registration", "Make / type", "Owner / truck", "Status"],
    rows: [
      ...trucks.map((truck) => [
        "Truck",
        truck.registration,
        [truck.make, truck.model].filter(Boolean).join(" ") || "—",
        truck.owner.name,
        truck.status,
      ]),
      ...trailers.map((trailer) => [
        "Trailer",
        trailer.registration,
        trailer.type ?? "—",
        trailer.truck?.registration ?? "Unassigned",
        trailer.status,
      ]),
    ],
  };
}

async function stockIssues(): Promise<ReportSection> {
  const rows = await prisma.stockIssue.findMany({
    orderBy: { issuedAt: "desc" },
    include: {
      sparePart: { select: { code: true, name: true, unit: true } },
      truck: { select: { registration: true } },
      owner: { select: { name: true } },
    },
  });
  return {
    id: "stock-issues",
    title: "Stock issues",
    columns: ["Issue / date", "Part", "Going to vehicle", "Owner", "Quantity", "Received by"],
    rows: rows.map((issue) => [
      `${date(issue.issuedAt)} · ${issue.issueNumber}`,
      `${issue.sparePart.code} · ${issue.sparePart.name}`,
      issue.truck.registration,
      issue.owner.name,
      `${issue.quantity} ${issue.sparePart.unit}`,
      issue.receivedBy,
    ]),
  };
}

const reportLoaders: Record<Exclude<(typeof reportTypes)[number], "all">, () => Promise<ReportSection>> = {
  "petty-cash": pettyCash,
  "trip-invoices": tripInvoices,
  bills,
  trips,
  fleet,
  "stock-issues": stockIssues,
};

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") ?? "all";
  if (!reportTypes.includes(type as (typeof reportTypes)[number])) {
    return NextResponse.json({ error: "Select a supported report." }, { status: 400 });
  }

  try {
    const sections = type === "all"
      ? await Promise.all(Object.values(reportLoaders).map((load) => load()))
      : [await reportLoaders[type as Exclude<(typeof reportTypes)[number], "all">]()];
    return NextResponse.json({ type, sections });
  } catch (error) {
    console.error("Failed to load report:", error);
    return NextResponse.json({ error: "Could not load this report." }, { status: 503 });
  }
}
