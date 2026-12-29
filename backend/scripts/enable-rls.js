require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  try {
    const tables = await prisma.$queryRawUnsafe(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
    );

    for (const t of tables) {
      const safeName = t.tablename.replace(/"/g, '""');
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "public"."${safeName}" ENABLE ROW LEVEL SECURITY;`,
      );
    }

    try {
      await prisma.$executeRawUnsafe(
        'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;',
      );
    } catch (err) {
      console.log('Revoke note:', err.message);
    }

    const status = await prisma.$queryRawUnsafe(
      "SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
    );
    console.log('RLS status:');
    for (const row of status) {
      console.log(`  ${row.tablename}: rowsecurity=${row.rowsecurity}`);
    }

    const [babies, users, hospitals] = await Promise.all([
      prisma.baby.count(),
      prisma.user.count(),
      prisma.hospital.count(),
    ]);
    console.log('Prisma verification:', { babies, users, hospitals });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
