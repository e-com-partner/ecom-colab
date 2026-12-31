import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.referralCommission.findMany({
    where: { orderId: { not: null } },
    select: {
      id: true,
      attributionId: true,
      orderId: true,
      status: true,
      amount: true,
      idempotencyKey: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  const groups = new Map();
  for (const row of rows) {
    const key = `${row.attributionId}::${row.orderId}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const duplicates = Array.from(groups.entries()).filter(([, list]) => list.length > 1);
  console.log(
    JSON.stringify(
      {
        totalOrderCommissions: rows.length,
        duplicateGroups: duplicates.length,
        duplicates: duplicates.map(([key, list]) => ({
          key,
          count: list.length,
          paidCount: list.filter((r) => r.status === "PAID").length,
          rows: list,
        })),
      },
      null,
      2,
    ),
  );

  if (duplicates.length > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
