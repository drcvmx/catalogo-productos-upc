import { config as loadEnv } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { resolve } from 'node:path';
import { importCatalog } from '../src/load/catalog-importer';

loadEnv({ path: resolve(__dirname, '../../.env') });

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const summary = await importCatalog(prisma, resolve(__dirname, '../../data/productos.csv'));
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});