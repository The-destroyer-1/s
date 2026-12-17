import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const owners = await prisma.owner.findMany({
      where: { name: "Samih" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
    return NextResponse.json(owners);
  } catch (error) {
    console.error("Failed to load the owner record:", error);
    return NextResponse.json(
      { error: "Could not load owners. Check the database connection and run the seed." },
      { status: 503 },
    );
  }
}
