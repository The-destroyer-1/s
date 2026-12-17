import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const owners = await prisma.owner.findMany({ select: { id: true, name: true } });
  if (owners.length === 0) {
    await prisma.owner.create({ data: { name: "Samih" } });
  } else if (owners.length === 1 && owners[0].name !== "Samih") {
    await prisma.owner.update({
      where: { id: owners[0].id },
      data: { name: "Samih" },
    });
  } else if (owners.length !== 1 || owners[0].name !== "Samih") {
    throw new Error("The owner table must contain only Samih before seeding. Resolve existing owner records manually.");
  }
  console.log("Seeded the sole initial owner: Samih.");
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
