import { BadRequestException, Controller, Get, Param, Query } from '@nestjs/common';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  list() {
    return this.categoriesService.list();
  }

  @Get('subcategories')
  listSubCategoriesByQuery(@Query('categoryCode') categoryCode: string | undefined) {
    if (categoryCode === undefined) {
      throw new BadRequestException('El query categoryCode es obligatorio');
    }
    return this.categoriesService.listSubCategories(categoryCode);
  }

  @Get(':categoryCode/subcategories')
  listSubCategories(@Param('categoryCode') categoryCode: string) {
    return this.categoriesService.listSubCategories(categoryCode);
  }
}