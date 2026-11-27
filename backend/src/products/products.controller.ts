import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { ProductsService } from './products.service';

type RequestWithUser = Request & {
  user: { username: string; role: Role };
};

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  list() {
    return this.productsService.list();
  }

  @Get(':id')
  getById(@Param('id') id: string) {
    return this.productsService.getById(id);
  }

  @Post()
  create(@Body() body: Record<string, unknown>, @Req() request: RequestWithUser) {
    return this.productsService.create(body, request.user);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Req() request: RequestWithUser,
  ) {
    return this.productsService.update(id, body, request.user);
  }

  @Patch(':id')
  patch(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Req() request: RequestWithUser,
  ) {
    return this.productsService.update(id, body, request.user);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }

  @Post(':id/delete')
  removePost(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}