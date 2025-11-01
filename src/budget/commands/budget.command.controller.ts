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
import { BudgetCommandHandler } from './budget.command-handler';
import { SetBudgetDto } from './set-budget.command';
import { UpdateBudgetDto } from './update-budget.command';

@ApiTags('Budgets')
@Controller('budgets')
export class BudgetCommandController {
  constructor(private readonly commandHandler: BudgetCommandHandler) {}

  @Post()
  @ApiOperation({ summary: 'Set a monthly budget for a category' })
  @ApiResponse({
    status: 201,
    description: 'Budget set successfully',
    schema: {
      type: 'object',
      properties: {
        budgetId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @HttpCode(HttpStatus.CREATED)
  async setBudget(@Body() dto: SetBudgetDto) {
    const budgetId = await this.commandHandler.setBudget(
      dto.categoryId,
      dto.month,
      dto.amount,
      dto.description,
    );
    return { budgetId };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a budget' })
  @ApiParam({ name: 'id', description: 'Budget ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Budget updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Budget not found' })
  @HttpCode(HttpStatus.OK)
  async updateBudget(
    @Param('id') budgetId: string,
    @Body() dto: UpdateBudgetDto,
  ) {
    await this.commandHandler.updateBudget(
      budgetId,
      dto.amount,
      dto.description,
    );
    return { message: 'Budget updated successfully' };
  }
}
