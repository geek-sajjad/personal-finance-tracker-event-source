import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BudgetEntity } from '../read-models/budget.entity';
import { BudgetSpending } from '../read-models/budget-spending.entity';

export interface BudgetSummary {
  budgetId: string;
  categoryId: string;
  month: string;
  budgetAmount: number;
  spent: number;
  remaining: number;
  percentageUsed: number;
  description?: string;
}

@Injectable()
export class BudgetQueryService {
  constructor(
    @InjectRepository(BudgetEntity)
    private readonly budgetRepository: Repository<BudgetEntity>,
    @InjectRepository(BudgetSpending)
    private readonly budgetSpendingRepository: Repository<BudgetSpending>,
  ) {}

  async getBudgetSummary(month: string): Promise<BudgetSummary[]> {
    const budgets = await this.budgetRepository.find({
      where: { month },
      order: { createdAt: 'ASC' },
    });

    const summaries: BudgetSummary[] = [];

    for (const budget of budgets) {
      const spending = await this.budgetSpendingRepository.findOne({
        where: {
          categoryId: budget.categoryId,
          month: budget.month,
        },
      });

      const spent = spending ? Number(spending.spent) : 0;
      const budgetAmount = Number(budget.amount);
      const remaining = budgetAmount - spent;
      const percentageUsed =
        budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;

      summaries.push({
        budgetId: budget.budgetId,
        categoryId: budget.categoryId,
        month: budget.month,
        budgetAmount,
        spent,
        remaining,
        percentageUsed,
        description: budget.description,
      });
    }

    return summaries;
  }

  async getBudgetByCategory(
    categoryId: string,
    month: string,
  ): Promise<BudgetSummary> {
    const budget = await this.budgetRepository.findOne({
      where: { categoryId, month },
    });

    if (!budget) {
      throw new NotFoundException(
        `Budget not found for category ${categoryId} in month ${month}`,
      );
    }

    const spending = await this.budgetSpendingRepository.findOne({
      where: { categoryId, month },
    });

    const spent = spending ? Number(spending.spent) : 0;
    const budgetAmount = Number(budget.amount);
    const remaining = budgetAmount - spent;
    const percentageUsed = budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;

    return {
      budgetId: budget.budgetId,
      categoryId: budget.categoryId,
      month: budget.month,
      budgetAmount,
      spent,
      remaining,
      percentageUsed,
      description: budget.description,
    };
  }
}
