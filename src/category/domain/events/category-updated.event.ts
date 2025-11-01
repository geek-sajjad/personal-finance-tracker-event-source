import { DomainEvent } from '../../../common/domain/domain-event.interface';

export class CategoryUpdatedEvent implements DomainEvent {
  eventId: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: {
    categoryId: string;
    name?: string;
    description?: string;
    color?: string;
  };
  occurredOn: Date;
  version: number;
}
