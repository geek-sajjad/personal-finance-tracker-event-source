import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class BudgetSetEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    budgetId: string;
    categoryId: string;
    month: string; // Format: YYYY-MM
    amount: number;
    description?: string;
  };
  occurredOn: Date;
  version: number;
}
