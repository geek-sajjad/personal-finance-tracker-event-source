import { Controller, Get, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { CategoryQueryService } from './category.query.service';

@ApiTags('Categories')
@Controller('categories')
export class CategoryQueryController {
  constructor(private readonly queryService: CategoryQueryService) {}

  @Get()
  @ApiOperation({ summary: 'Get all categories' })
  @ApiResponse({
    status: 200,
    description: 'List of categories',
  })
  @HttpCode(HttpStatus.OK)
  async getAllCategories() {
    return await this.queryService.getAllCategories();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get category by ID' })
  @ApiParam({ name: 'id', description: 'Category ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Category details',
  })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @HttpCode(HttpStatus.OK)
  async getCategory(@Param('id') categoryId: string) {
    return await this.queryService.getCategory(categoryId);
  }
}
