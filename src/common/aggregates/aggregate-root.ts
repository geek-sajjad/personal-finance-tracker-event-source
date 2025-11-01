import { DomainEvent } from '../domain/domain-event.interface';
import { v4 as uuidv4 } from 'uuid';

export abstract class AggregateRoot {
  protected id: string;
  protected version: number = 0;
  private uncommittedEvents: DomainEvent[] = [];

  constructor(id?: string) {
    this.id = id || uuidv4();
  }

  getId(): string {
    return this.id;
  }

  getVersion(): number {
    return this.version;
  }

  getUncommittedEvents(): DomainEvent[] {
    return [...this.uncommittedEvents];
  }

  markEventsAsCommitted(): void {
    this.uncommittedEvents = [];
  }

  protected apply(event: DomainEvent): void {
    this.handle(event);
    this.version++;
    this.uncommittedEvents.push(event);
  }

  loadFromHistory(events: DomainEvent[]): void {
    events.forEach((event) => {
      this.handle(event);
      this.version = event.version;
    });
  }

  protected abstract handle(event: DomainEvent): void;

  protected createEvent(
    eventType: string,
    aggregateType: string,
    eventData: Record<string, any>,
  ): DomainEvent {
    return {
      eventId: uuidv4(),
      aggregateId: this.id,
      aggregateType,
      eventType,
      eventData,
      occurredOn: new Date(),
      version: this.version + 1,
    };
  }
}
