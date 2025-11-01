import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class BudgetUpdatedEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    budgetId: string;
    amount?: number;
    description?: string;
  };
  occurredOn: Date;
  version: number;
}
