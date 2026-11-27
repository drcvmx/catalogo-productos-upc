import { config as loadEnv } from 'dotenv';
import { parse } from 'csv-parse/sync';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma, PrismaClient, Role } from '@prisma/client';

loadEnv({ path: resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();
const csvPath = resolve(__dirname, '../../data/productos.csv');
const expectedHeaders = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
];

const initialUsers = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: Role.admin },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: Role.manager,
  },
];

type SanitizationWarning = {
  type: string;
  from: string;
  to?: string;
};

type ImportRow = {
  rowNumber: number;
  originalRow: string[];
  id: string;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
  warnings: SanitizationWarning[];
};

function parseUtcDate(
  value: string,
  rowNumber: number,
  field: string,
  warnings: SanitizationWarning[],
): Date {
  let normalizedValue = value;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) {
    const legacyDate = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(value);
    if (!legacyDate) {
      throw new Error(`Fila ${rowNumber}: ${field} no es UTC ISO 8601: ${value}`);
    }
    normalizedValue = `${legacyDate[3]}-${legacyDate[2]}-${legacyDate[1]}T${legacyDate[4]}:${legacyDate[5]}:00Z`;
    warnings.push({
      type: 'legacy_date_normalized_to_utc',
      from: value,
      to: normalizedValue,
    });
  }

  const parsed = new Date(normalizedValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Fila ${rowNumber}: ${field} no es una fecha válida: ${value}`);
  }
  return parsed;
}

function normalizeUpc(
  rawValue: string,
  rowNumber: number,
  warnings: SanitizationWarning[],
): { upcCode: string; valueBeforePadding: string; wasPadded: boolean } {
  let value = rawValue.trim();

  if (/^\d+(?:\.\d+)?[eE][+-]?\d+$/.test(value)) {
    const expanded = Number(value);
    if (!Number.isSafeInteger(expanded)) {
      throw new Error(`Fila ${rowNumber}: UPC científico fuera de rango: ${rawValue}`);
    }
    const expandedValue = String(expanded);
    warnings.push({
      type: 'scientific_notation_expanded',
      from: rawValue,
      to: expandedValue,
    });
    value = expandedValue;
  }

  if (/^[0-9Oo]+$/.test(value) && /[Oo]/.test(value)) {
    const corrected = value.replace(/[Oo]/g, '0');
    warnings.push({ type: 'letter_o_replaced_with_zero', from: value, to: corrected });
    value = corrected;
  }

  const valueBeforePadding = value;
  const wasPadded = value.length === 11 && /^\d{11}$/.test(value);
  if (wasPadded) {
    value = value.padStart(12, '0');
    warnings.push({ type: 'left_padded_to_12_digits', from: valueBeforePadding, to: value });
  }

  if (!/^\d{12}$/.test(value)) {
    throw new Error(`Fila ${rowNumber}: UPC inválido después de sanear: ${rawValue}`);
  }

  return { upcCode: value, valueBeforePadding, wasPadded };
}

function parseRows(records: string[][]): {
  rows: ImportRow[];
  sanitizedRows: Array<{
    rowNumber: number;
    warnings: SanitizationWarning[];
    originalRow: string[];
  }>;
} {
  const headers = records[0];
  if (!headers || headers.join(',') !== expectedHeaders.join(',')) {
    throw new Error(`Cabecera CSV inesperada: ${headers?.join(',') ?? '(vacía)'}`);
  }

  const rows = records.slice(1).map((record, index): ImportRow => {
    const rowNumber = index + 2;
    if (record.length < expectedHeaders.length) {
      throw new Error(`Fila ${rowNumber}: se esperaban 9 columnas, llegaron ${record.length}`);
    }

    const warnings: SanitizationWarning[] = [];
    const extraDescriptionColumns = record.length - expectedHeaders.length;
    const upcIndex = record.length - 7;
    const upcDescription = record.slice(1, upcIndex).join(',').trim();
    if (extraDescriptionColumns > 0) {
      warnings.push({
        type: 'unescaped_comma_reconstructed',
        from: record.slice(1, upcIndex).join(','),
        to: upcDescription,
      });
    }

    const normalized = normalizeUpc(record[upcIndex], rowNumber, warnings);
    const field = (offset: number) => record[upcIndex + offset]?.trim() ?? '';
    const row: ImportRow = {
      rowNumber,
      originalRow: record,
      id: record[0].trim(),
      upcDescription,
      upcCode: normalized.upcCode,
      categoryCode: field(1),
      subCategoryCode: field(2),
      dateAdded: parseUtcDate(field(3), rowNumber, 'DateAdded', warnings),
      updatedDate: parseUtcDate(field(4), rowNumber, 'UpdatedDate', warnings),
      addedBy: field(5),
      modifiedBy: field(6),
      warnings,
    };
    return row;
  });

  return {
    rows,
    sanitizedRows: rows
      .filter((row) => row.warnings.length > 0)
      .map(({ rowNumber, warnings, originalRow }) => ({
        rowNumber,
        warnings,
        originalRow,
      })),
  };
}

function groupByUpc(rows: ImportRow[]): Map<string, ImportRow[]> {
  const grouped = new Map<string, ImportRow[]>();
  for (const row of rows) {
    const group = grouped.get(row.upcCode) ?? [];
    group.push(row);
    grouped.set(row.upcCode, group);
  }
  return grouped;
}

function conflictDetails(groups: Map<string, ImportRow[]>) {
  return [...groups.entries()]
    .filter(([, rows]) => rows.length > 1)
    .map(([upcCode, rows]) => ({
      upcCode,
      consolidatedRows: rows.length,
      winnerRow: rows.at(-1)!.rowNumber,
      originalRows: rows.map((row) => ({
        rowNumber: row.rowNumber,
        upcDescription: row.upcDescription,
        categoryCode: row.categoryCode,
        subCategoryCode: row.subCategoryCode,
        dateAdded: row.dateAdded.toISOString(),
        updatedDate: row.updatedDate.toISOString(),
        addedBy: row.addedBy,
        modifiedBy: row.modifiedBy,
        originalRow: row.originalRow,
      })),
    }));
}

async function persistImport(
  rows: ImportRow[],
  groups: Map<string, ImportRow[]>,
): Promise<{ usersCreated: number; usersUpdated: number }> {
  return prisma.$transaction(
    async (transaction: Prisma.TransactionClient) => {
      const categories = [...new Set(rows.map((row) => row.categoryCode))];
      for (const categoryCode of categories) {
        await transaction.category.upsert({
          where: { categoryCode },
          create: { categoryCode },
          update: {},
        });
      }

      const subCategories = new Map<string, { categoryCode: string; subCategoryCode: string }>();
      for (const row of rows) {
        const key = `${row.categoryCode}\u0000${row.subCategoryCode}`;
        subCategories.set(key, {
          categoryCode: row.categoryCode,
          subCategoryCode: row.subCategoryCode,
        });
      }
      for (const subCategory of subCategories.values()) {
        await transaction.subCategory.upsert({
          where: {
            categoryCode_subCategoryCode: subCategory,
          },
          create: subCategory,
          update: {},
        });
      }

      const existingUsers = await transaction.user.findMany({
        where: { username: { in: initialUsers.map((user) => user.username) } },
        select: { username: true },
      });
      const existingUsernames = new Set(existingUsers.map((user) => user.username));
      for (const user of initialUsers) {
        await transaction.user.upsert({
          where: { username: user.username },
          create: user,
          update: { password: user.password, role: user.role },
        });
      }

      for (const rowsForUpc of groups.values()) {
        const row = rowsForUpc.at(-1)!;
        const upcCode = BigInt(row.upcCode);
        const productData = {
          upcDescription: row.upcDescription,
          categoryCode: row.categoryCode,
          subCategoryCode: row.subCategoryCode,
          dateAdded: row.dateAdded,
          updatedDate: row.updatedDate,
          addedBy: row.addedBy,
          modifiedBy: row.modifiedBy,
        };
        await transaction.product.upsert({
          where: { upcCode },
          create: { upcCode, ...productData },
          update: productData,
        });
      }

      return {
        usersCreated: initialUsers.filter((user) => !existingUsernames.has(user.username)).length,
        usersUpdated: initialUsers.filter((user) => existingUsernames.has(user.username)).length,
      };
    },
    { timeout: 60_000 },
  );
}

async function main(): Promise<void> {
  const csv = await readFile(csvPath, 'utf8');
  const records = parse(csv, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
  }) as string[][];
  const { rows, sanitizedRows } = parseRows(records);
  const groups = groupByUpc(rows);
  const userCounts = await persistImport(rows, groups);
  const [categoryCount, subCategoryCount, productCount] = await prisma.$transaction([
    prisma.category.count(),
    prisma.subCategory.count(),
    prisma.product.count(),
  ]);

  const summary = {
    rowsRead: rows.length,
    uniqueCategoriesLoaded: categoryCount,
    uniqueSubCategoriesLoaded: subCategoryCount,
    uniqueProductsPersisted: productCount,
    initialUsers: {
      total: initialUsers.length,
      created: userCounts.usersCreated,
      updated: userCounts.usersUpdated,
    },
    consolidation: 'Deterministic Last-Write-Wins by unique upcCode',
    warnings: {
      sanitizedRows,
      consolidatedDuplicateUpcs: conflictDetails(groups),
    },
  };

  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });