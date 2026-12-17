import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const trailers = await prisma.trailer.findMany({
      where: { status: "Active" },
      orderBy: { registration: "asc" },
      select: { id: true, registration: true, truckId: true },
    });
    return NextResponse.json(trailers);
  } catch (error) {
    console.error("Failed to load trailers:", error);
    return NextResponse.json({ error: "Could not load trailers." }, { status: 503 });
  }
}
