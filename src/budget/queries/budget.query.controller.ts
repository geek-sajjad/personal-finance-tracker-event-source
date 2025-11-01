import {
  Controller,
  Get,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { BudgetQueryService } from './budget.query.service';

@ApiTags('Budgets')
@Controller('budgets')
export class BudgetQueryController {
  constructor(private readonly queryService: BudgetQueryService) {}

  @Get()
  @ApiOperation({ summary: 'Get budget summaries for a month' })
  @ApiQuery({
    name: 'month',
    description: 'Month in YYYY-MM format',
    example: '2024-01',
    required: true,
  })
  @ApiResponse({
    status: 200,
    description: 'Budget summaries retrieved successfully',
  })
  @HttpCode(HttpStatus.OK)
  async getBudgetSummaries(@Query('month') month: string) {
    return await this.queryService.getBudgetSummary(month);
  }

  @Get(':categoryId/:month')
  @ApiOperation({ summary: 'Get budget summary for a category and month' })
  @ApiParam({ name: 'categoryId', description: 'Category ID', type: 'string' })
  @ApiParam({
    name: 'month',
    description: 'Month in YYYY-MM format',
    type: 'string',
  })
  @ApiResponse({
    status: 200,
    description: 'Budget summary retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  @HttpCode(HttpStatus.OK)
  async getBudgetByCategory(
    @Param('categoryId') categoryId: string,
    @Param('month') month: string,
  ) {
    return await this.queryService.getBudgetByCategory(categoryId, month);
  }
}
