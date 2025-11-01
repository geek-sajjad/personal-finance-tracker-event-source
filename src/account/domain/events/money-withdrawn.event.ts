import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class MoneyWithdrawnEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    amount: number;
    transactionId: string;
    description?: string;
  };
  occurredOn: Date;
  version: number;
}
