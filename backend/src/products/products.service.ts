import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Actor = { username: string };
type ProductInput = Record<string, unknown>;

const productSelection = {
  id: true,
  upcDescription: true,
  upcCode: true,
  categoryCode: true,
  subCategoryCode: true,
  dateAdded: true,
  updatedDate: true,
  addedBy: true,
  modifiedBy: true,
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.product.findMany({
      select: productSelection,
      orderBy: [{ upcDescription: 'asc' }, { id: 'asc' }],
    });
  }

  async getById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: productSelection,
    });
    if (!product) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }
    return product;
  }

  async create(input: ProductInput, actor: Actor) {
    this.requireFields(input, ['upcCode', 'categoryCode', 'subCategoryCode']);
    const upcCode = this.parseUpc(input.upcCode);
    await this.ensureUpcAvailable(upcCode);
    await this.ensureSubCategory(input.categoryCode, input.subCategoryCode);

    const now = new Date();
    const data = {
      upcCode,
      upcDescription: this.optionalString(input, 'upcDescription', ''),
      categoryCode: input.categoryCode as string,
      subCategoryCode: input.subCategoryCode as string,
      dateAdded: this.parseDate(input.dateAdded, 'dateAdded') ?? now,
      updatedDate: this.parseDate(input.updatedDate, 'updatedDate') ?? now,
      addedBy: this.optionalString(input, 'addedBy', actor.username),
      modifiedBy: this.optionalString(input, 'modifiedBy', actor.username),
    };

    try {
      return await this.prisma.product.create({ data, select: productSelection });
    } catch (error) {
      this.throwForUniqueConstraint(error, 'El código UPC ya existe');
      throw error;
    }
  }

  async update(id: string, input: ProductInput, actor: Actor) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }

    const upcCode = input.upcCode === undefined ? existing.upcCode : this.parseUpc(input.upcCode);
    const categoryCode = this.optionalString(input, 'categoryCode', existing.categoryCode);
    const subCategoryCode = this.optionalString(
      input,
      'subCategoryCode',
      existing.subCategoryCode,
    );

    if (upcCode !== existing.upcCode) {
      await this.ensureUpcAvailable(upcCode, id);
    }
    if (categoryCode !== existing.categoryCode || subCategoryCode !== existing.subCategoryCode) {
      await this.ensureSubCategory(categoryCode, subCategoryCode);
    }

    const now = new Date();
    const data: Prisma.ProductUncheckedUpdateInput = {
      upcCode,
      categoryCode,
      subCategoryCode,
      upcDescription: this.optionalString(
        input,
        'upcDescription',
        existing.upcDescription,
      ),
      dateAdded: this.parseDate(input.dateAdded, 'dateAdded') ?? existing.dateAdded,
      updatedDate: this.parseDate(input.updatedDate, 'updatedDate') ?? now,
      addedBy: this.optionalString(input, 'addedBy', existing.addedBy),
      modifiedBy: this.optionalString(input, 'modifiedBy', actor.username),
    };

    try {
      return await this.prisma.product.update({
        where: { id },
        data,
        select: productSelection,
      });
    } catch (error) {
      this.throwForUniqueConstraint(error, 'El código UPC ya existe');
      throw error;
    }
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }
    await this.prisma.product.delete({ where: { id } });
    return { deleted: true, id };
  }

  private requireFields(input: ProductInput, fields: string[]): void {
    for (const field of fields) {
      if (input[field] === undefined || input[field] === null) {
        throw new BadRequestException(`El campo ${field} es obligatorio`);
      }
    }
  }

  private parseUpc(value: unknown): bigint {
    if (typeof value !== 'string' || !/^\d{12}$/.test(value)) {
      throw new BadRequestException('El campo upcCode debe contener exactamente 12 dígitos');
    }
    return BigInt(value);
  }

  private parseDate(value: unknown, field: string): Date | undefined {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)
    ) {
      throw new BadRequestException(`${field} debe usar UTC ISO 8601 (YYYY-MM-DDTHH:mm:ssZ)`);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime()) || date.toISOString().replace('.000Z', 'Z') !== value) {
      throw new BadRequestException(`${field} no es una fecha UTC válida`);
    }
    return date;
  }

  private optionalString(input: ProductInput, field: string, fallback: string): string {
    const value = input[field];
    if (value === undefined || value === null) {
      return fallback;
    }
    if (typeof value !== 'string') {
      throw new BadRequestException(`El campo ${field} debe ser texto`);
    }
    return value;
  }

  private async ensureUpcAvailable(upcCode: bigint, exceptId?: string): Promise<void> {
    const existing = await this.prisma.product.findUnique({
      where: { upcCode },
      select: { id: true },
    });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException('El código UPC ya existe');
    }
  }

  private async ensureSubCategory(
    categoryCode: unknown,
    subCategoryCode: unknown,
  ): Promise<void> {
    if (typeof categoryCode !== 'string' || typeof subCategoryCode !== 'string') {
      throw new BadRequestException('categoryCode y subCategoryCode deben ser texto');
    }
    const subCategory = await this.prisma.subCategory.findUnique({
      where: { categoryCode_subCategoryCode: { categoryCode, subCategoryCode } },
      select: { categoryCode: true },
    });
    if (!subCategory) {
      throw new BadRequestException(
        'La subcategoría no existe o no pertenece a la categoría indicada',
      );
    }
  }

  private throwForUniqueConstraint(error: unknown, message: string): void {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException(message);
    }
  }
}