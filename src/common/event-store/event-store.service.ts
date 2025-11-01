import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEntity } from './event.entity';
import { DomainEvent } from '../domain/domain-event.interface';

@Injectable()
export class EventStoreService {
  constructor(
    @InjectRepository(EventEntity)
    private readonly eventRepository: Repository<EventEntity>,
  ) {}

  async appendEvents(
    aggregateId: string,
    aggregateType: string,
    events: DomainEvent[],
    expectedVersion: number,
  ): Promise<void> {
    // Check optimistic concurrency
    const lastEvent = await this.eventRepository.findOne({
      where: {
        aggregateId,
        aggregateType,
      },
      order: {
        version: 'DESC',
      },
    });

    if (lastEvent && lastEvent.version !== expectedVersion) {
      throw new Error(
        `Concurrency conflict: expected version ${expectedVersion}, but found ${lastEvent.version}`,
      );
    }

    // Save events
    const eventEntities = events.map((event, index) => {
      const entity = new EventEntity();
      entity.aggregateId = aggregateId;
      entity.aggregateType = aggregateType;
      entity.eventType = event.eventType;
      entity.eventData = event.eventData;
      entity.version = expectedVersion + index + 1;
      return entity;
    });

    await this.eventRepository.save(eventEntities);
  }

  async getEvents(
    aggregateId: string,
    aggregateType: string,
  ): Promise<DomainEvent[]> {
    const events = await this.eventRepository.find({
      where: {
        aggregateId,
        aggregateType,
      },
      order: {
        version: 'ASC',
      },
    });

    return events.map((event) => ({
      eventId: event.id,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      eventType: event.eventType,
      eventData: event.eventData,
      occurredOn: event.timestamp,
      version: event.version,
    }));
  }

  async getEventsByType(eventType: string): Promise<DomainEvent[]> {
    const events = await this.eventRepository.find({
      where: {
        eventType,
      },
      order: {
        timestamp: 'ASC',
      },
    });

    return events.map((event) => ({
      eventId: event.id,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      eventType: event.eventType,
      eventData: event.eventData,
      occurredOn: event.timestamp,
      version: event.version,
    }));
  }
}
