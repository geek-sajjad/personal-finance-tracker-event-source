import { Injectable } from '@nestjs/common';
import { EventStoreService } from '../../common/event-store/event-store.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { Budget } from '../domain/budget.aggregate';

@Injectable()
export class BudgetCommandHandler {
  constructor(
    private readonly eventStore: EventStoreService,
    private readonly eventBus: EventBusService,
  ) {}

  async setBudget(
    categoryId: string,
    month: string,
    amount: number,
    description?: string,
  ): Promise<string> {
    const budget = Budget.create(categoryId, month, amount, description);
    const events = budget.getUncommittedEvents();

    await this.eventStore.appendEvents(budget.getId(), 'Budget', events, 0);

    for (const event of events) {
      await this.eventBus.publish(event);
    }

    budget.markEventsAsCommitted();
    return budget.getId();
  }

  async updateBudget(
    budgetId: string,
    amount?: number,
    description?: string,
  ): Promise<void> {
    const budget = await this.loadBudget(budgetId);
    budget.update(amount, description);
    await this.saveBudget(budget);
  }

  private async loadBudget(budgetId: string): Promise<Budget> {
    const events = await this.eventStore.getEvents(budgetId, 'Budget');
    const budget = new Budget(budgetId);
    budget.loadFromHistory(events);
    return budget;
  }

  private async saveBudget(budget: Budget): Promise<void> {
    const events = budget.getUncommittedEvents();
    if (events.length === 0) {
      return;
    }

    await this.eventStore.appendEvents(
      budget.getId(),
      'Budget',
      events,
      budget.getVersion() - events.length,
    );

    for (const event of events) {
      await this.eventBus.publish(event);
    }

    budget.markEventsAsCommitted();
  }
}
