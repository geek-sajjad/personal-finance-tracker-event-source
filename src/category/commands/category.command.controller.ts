import {
  Controller,
  Post,
  Put,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { CategoryCommandHandler } from './category.command-handler';
import { CreateCategoryDto } from './create-category.command';
import { UpdateCategoryDto } from './update-category.command';

@ApiTags('Categories')
@Controller('categories')
export class CategoryCommandController {
  constructor(private readonly commandHandler: CategoryCommandHandler) {}

  @Post()
  @ApiOperation({ summary: 'Create a new category' })
  @ApiResponse({
    status: 201,
    description: 'Category created successfully',
    schema: {
      type: 'object',
      properties: {
        categoryId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @HttpCode(HttpStatus.CREATED)
  async createCategory(@Body() dto: CreateCategoryDto) {
    const categoryId = await this.commandHandler.createCategory(
      dto.name,
      dto.description,
      dto.color,
    );
    return { categoryId };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a category' })
  @ApiParam({ name: 'id', description: 'Category ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Category updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @HttpCode(HttpStatus.OK)
  async updateCategory(
    @Param('id') categoryId: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    await this.commandHandler.updateCategory(
      categoryId,
      dto.name,
      dto.description,
      dto.color,
    );
    return { message: 'Category updated successfully' };
  }
}
