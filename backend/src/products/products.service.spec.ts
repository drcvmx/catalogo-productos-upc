import { jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const actor = { username: 'admin@prueba.local' };
  let prisma: {
    product: { findUnique: jest.Mock; create: jest.Mock };
    subCategory: { findUnique: jest.Mock };
  };
  let service: ProductsService;

  beforeEach(() => {
    prisma = {
      product: { findUnique: jest.fn(), create: jest.fn() },
      subCategory: { findUnique: jest.fn() },
    };
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  it('reports the first required field missing', async () => {
    await expect(service.create({}, actor)).rejects.toMatchObject({
      message: 'El campo upcCode es obligatorio',
      getStatus: expect.any(Function),
    });
  });

  it('rejects a UPC already present in the catalog', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 'existing-id' });

    await expect(
      service.create(
        { upcCode: '123456789012', categoryCode: 'BEB', subCategoryCode: 'BEB-AGU' },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a subcategory that does not belong to the requested category', async () => {
    prisma.product.findUnique.mockResolvedValue(null);
    prisma.subCategory.findUnique.mockResolvedValue(null);

    await expect(
      service.create(
        { upcCode: '123456789012', categoryCode: 'BEB', subCategoryCode: 'LAC-LEC' },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});