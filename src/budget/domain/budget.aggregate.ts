import { AggregateRoot } from '../../common/aggregates/aggregate-root';
import { DomainEvent } from '../../common/domain/domain-event.interface';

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

    const eventData: any = { budgetId: this.id };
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
      case 'BudgetSet':
        this.categoryId = event.eventData.categoryId;
        this.month = event.eventData.month;
        this.amount = event.eventData.amount;
        this.description = event.eventData.description;
        break;

      case 'BudgetUpdated':
        if (event.eventData.amount !== undefined) {
          this.amount = event.eventData.amount;
        }
        if (event.eventData.description !== undefined) {
          this.description = event.eventData.description;
        }
        break;

      default:
        break;
    }
  }
}
