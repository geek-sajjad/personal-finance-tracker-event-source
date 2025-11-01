import { AggregateRoot } from '../../common/aggregates/aggregate-root';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { BudgetSetEvent } from './events/budget-set.event';
import { BudgetUpdatedEvent } from './events/budget-updated.event';

export class Budget extends AggregateRoot {
  private categoryId: string;
  private month: string; // YYYY-MM format
  private amount: number;
  private description?: string;

  static create(
    categoryId: string,
    month: string,
    amount: number,
    description?: string,
  ): Budget {
    const budget = new Budget();
    const event = budget.createEvent('BudgetSet', 'Budget', {
      budgetId: budget.id,
      categoryId,
      month,
      amount,
      description,
    });
    budget.apply(event);
    return budget;
  }

  update(amount?: number, description?: string): void {
    if (!amount && !description) {
      throw new Error('At least one field must be provided for update');
    }

    const eventData: BudgetUpdatedEvent['eventData'] = { budgetId: this.id };
    if (amount !== undefined) eventData.amount = amount;
    if (description !== undefined) eventData.description = description;

    const event = this.createEvent('BudgetUpdated', 'Budget', eventData);
    this.apply(event);
  }

  getCategoryId(): string {
    return this.categoryId;
  }

  getMonth(): string {
    return this.month;
  }

  getAmount(): number {
    return this.amount;
  }

  getDescription(): string | undefined {
    return this.description;
  }

  protected handle(event: DomainEvent): void {
    switch (event.eventType) {
      case 'BudgetSet': {
        const eventData = (event as BudgetSetEvent).eventData;
        this.categoryId = eventData.categoryId;
        this.month = eventData.month;
        this.amount = eventData.amount;
        this.description = eventData.description;
        break;
      }

      case 'BudgetUpdated': {
        const eventData = (event as BudgetUpdatedEvent).eventData;
        if (eventData.amount !== undefined) {
          this.amount = eventData.amount;
        }
        if (eventData.description !== undefined) {
          this.description = eventData.description;
        }
        break;
      }

      default:
        break;
    }
  }
}
