import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { importCatalog } from './catalog-importer';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LoadService {
  private readonly csvPath = resolve(process.cwd(), '../data/productos.csv');

  constructor(private readonly prisma: PrismaService) {}

  load() {
    return importCatalog(this.prisma, this.csvPath);
  }
}