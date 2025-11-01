import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { BudgetEntity } from './budget.entity';
import { BudgetSpending } from './budget-spending.entity';
import { BudgetSetEvent } from '../domain/events/budget-set.event';
import { BudgetUpdatedEvent } from '../domain/events/budget-updated.event';

@Injectable()
export class BudgetReadModelHandler implements OnModuleInit {
  constructor(
    @InjectRepository(BudgetEntity)
    private readonly budgetRepository: Repository<BudgetEntity>,
    @InjectRepository(BudgetSpending)
    private readonly budgetSpendingRepository: Repository<BudgetSpending>,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('BudgetSet', (event) =>
      this.handleBudgetSet(event),
    );
    this.eventBus.subscribe('BudgetUpdated', (event) =>
      this.handleBudgetUpdated(event),
    );
    // Track spending from withdrawals (we'll categorize them by category if categoryId is added to transactions)
    // For now, we'll note that this is a simplified version
    // In a full implementation, transactions would have categoryId
  }

  private async handleBudgetSet(event: DomainEvent): Promise<void> {
    const eventData = (event as BudgetSetEvent).eventData;
    const budget = new BudgetEntity();
    budget.budgetId = event.aggregateId;
    budget.categoryId = eventData.categoryId;
    budget.month = eventData.month;
    budget.amount = eventData.amount;
    budget.description = eventData.description;

    await this.budgetRepository.save(budget);

    // Initialize spending tracking
    const spending = new BudgetSpending();
    spending.categoryId = eventData.categoryId;
    spending.month = eventData.month;
    spending.spent = 0;

    await this.budgetSpendingRepository.save(spending);
  }

  private async handleBudgetUpdated(event: DomainEvent): Promise<void> {
    const eventData = (event as BudgetUpdatedEvent).eventData;
    const budget = await this.budgetRepository.findOne({
      where: { budgetId: event.aggregateId },
    });

    if (!budget) {
      throw new Error(`Budget ${event.aggregateId} not found in read model`);
    }

    if (eventData.amount !== undefined) {
      budget.amount = eventData.amount;
    }
    if (eventData.description !== undefined) {
      budget.description = eventData.description;
    }

    await this.budgetRepository.save(budget);
  }
}
