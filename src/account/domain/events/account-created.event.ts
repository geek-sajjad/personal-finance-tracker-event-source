import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class AccountCreatedEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    accountId: string;
    initialBalance: number;
    accountName?: string;
  };
  occurredOn: Date;
  version: number;
}
