import { parse } from 'csv-parse/sync';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Prisma, PrismaClient, Role } from '@prisma/client';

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
  { username: 'manager@prueba.local', password: 'Manager123!', role: Role.manager },
];

type SanitizationWarning = { type: string; from: string; to?: string };
type ImportRow = {
  rowNumber: number;
  originalRow: string[];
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
  const isoParts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(
    normalizedValue,
  );
  if (!isoParts) {
    throw new Error(`Fila ${rowNumber}: ${field} no es una fecha válida: ${value}`);
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText] = isoParts;
  const [year, month, day, hour, minute, second] = [
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
  ].map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    throw new Error(`Fila ${rowNumber}: ${field} no es una fecha válida: ${value}`);
  }
  const parsed = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const canonicalValue = parsed.toISOString().replace('.000Z', 'Z');
  if (canonicalValue !== normalizedValue) {
    warnings.push({
      type: 'invalid_calendar_date_normalized_to_utc',
      from: normalizedValue,
      to: canonicalValue,
    });
  }
  return parsed;
}

function normalizeUpc(
  rawValue: string,
  rowNumber: number,
  warnings: SanitizationWarning[],
): string {
  let value = rawValue.trim();
  if (/^\d+(?:\.\d+)?[eE][+-]?\d+$/.test(value)) {
    const expanded = Number(value);
    if (!Number.isSafeInteger(expanded)) {
      throw new Error(`Fila ${rowNumber}: UPC científico fuera de rango: ${rawValue}`);
    }
    const expandedValue = String(expanded);
    warnings.push({ type: 'scientific_notation_expanded', from: rawValue, to: expandedValue });
    value = expandedValue;
  }
  if (/^[0-9Oo]+$/.test(value) && /[Oo]/.test(value)) {
    const corrected = value.replace(/[Oo]/g, '0');
    warnings.push({ type: 'letter_o_replaced_with_zero', from: value, to: corrected });
    value = corrected;
  }
  if (value.length === 11 && /^\d{11}$/.test(value)) {
    const padded = value.padStart(12, '0');
    warnings.push({ type: 'left_padded_to_12_digits', from: value, to: padded });
    value = padded;
  }
  if (!/^\d{12}$/.test(value)) {
    throw new Error(`Fila ${rowNumber}: UPC inválido después de sanear: ${rawValue}`);
  }
  return value;
}

function parseRows(records: string[][]): {
  rows: ImportRow[];
  sanitizedRows: Array<{ rowNumber: number; warnings: SanitizationWarning[]; originalRow: string[] }>;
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
    const extraColumns = record.length - expectedHeaders.length;
    const upcIndex = record.length - 7;
    const upcDescription = record.slice(1, upcIndex).join(',').trim();
    if (extraColumns > 0) {
      warnings.push({
        type: 'unescaped_comma_reconstructed',
        from: upcDescription,
        to: upcDescription,
      });
    }
    const field = (offset: number) => record[upcIndex + offset]?.trim() ?? '';
    return {
      rowNumber,
      originalRow: record,
      upcDescription,
      upcCode: normalizeUpc(record[upcIndex], rowNumber, warnings),
      categoryCode: field(1),
      subCategoryCode: field(2),
      dateAdded: parseUtcDate(field(3), rowNumber, 'DateAdded', warnings),
      updatedDate: parseUtcDate(field(4), rowNumber, 'UpdatedDate', warnings),
      addedBy: field(5),
      modifiedBy: field(6),
      warnings,
    };
  });
  return {
    rows,
    sanitizedRows: rows
      .filter((row) => row.warnings.length > 0)
      .map(({ rowNumber, warnings, originalRow }) => ({ rowNumber, warnings, originalRow })),
  };
}

function groupByUpc(rows: ImportRow[]): Map<string, ImportRow[]> {
  const groups = new Map<string, ImportRow[]>();
  for (const row of rows) {
    const group = groups.get(row.upcCode) ?? [];
    group.push(row);
    groups.set(row.upcCode, group);
  }
  return groups;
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
  prisma: PrismaClient,
  rows: ImportRow[],
  groups: Map<string, ImportRow[]>,
) {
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
        subCategories.set(`${row.categoryCode}\u0000${row.subCategoryCode}`, {
          categoryCode: row.categoryCode,
          subCategoryCode: row.subCategoryCode,
        });
      }
      for (const subCategory of subCategories.values()) {
        await transaction.subCategory.upsert({
          where: { categoryCode_subCategoryCode: subCategory },
          create: subCategory,
          update: {},
        });
      }
      const usernames = initialUsers.map((user) => user.username);
      const existingUsers = await transaction.user.findMany({
        where: { username: { in: usernames } },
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

export async function importCatalog(
  prisma: PrismaClient,
  sourcePath = resolve(process.cwd(), '../data/productos.csv'),
): Promise<Record<string, unknown>> {
  const csv = await readFile(sourcePath, 'utf8');
  const records = parse(csv, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
  }) as string[][];
  const { rows, sanitizedRows } = parseRows(records);
  const groups = groupByUpc(rows);
  const userCounts = await persistImport(prisma, rows, groups);
  const [categoryCount, subCategoryCount, productCount] = await prisma.$transaction([
    prisma.category.count(),
    prisma.subCategory.count(),
    prisma.product.count(),
  ]);
  return {
    rowsRead: rows.length,
    uniqueCategoriesLoaded: categoryCount,
    uniqueSubCategoriesLoaded: subCategoryCount,
    uniqueProductsPersisted: productCount,
    initialUsers: { total: initialUsers.length, ...userCounts },
    consolidation: 'Deterministic Last-Write-Wins by unique upcCode',
    warnings: { sanitizedRows, consolidatedDuplicateUpcs: conflictDetails(groups) },
  };
}