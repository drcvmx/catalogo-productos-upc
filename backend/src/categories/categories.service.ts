import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.category.findMany({
      select: { categoryCode: true },
      orderBy: { categoryCode: 'asc' },
    });
  }

  listSubCategories(categoryCode: string) {
    return this.prisma.subCategory.findMany({
      where: { categoryCode },
      select: { categoryCode: true, subCategoryCode: true },
      orderBy: { subCategoryCode: 'asc' },
    });
  }
}