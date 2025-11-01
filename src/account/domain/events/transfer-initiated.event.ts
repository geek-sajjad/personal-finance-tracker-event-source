import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class TransferInitiatedEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    transferId: string;
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    description?: string;
  };
  occurredOn: Date;
  version: number;
}
