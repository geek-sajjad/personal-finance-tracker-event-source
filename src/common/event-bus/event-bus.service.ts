import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { DomainEvent } from '../domain/domain-event.interface';

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private publisher: Redis;
  private subscriber: Redis;
  private handlers: Map<string, Array<(event: DomainEvent) => Promise<void>>> =
    new Map();

  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {
    this.publisher = redis.duplicate();
    this.subscriber = redis.duplicate();
  }

  async onModuleInit() {
    await this.subscriber.psubscribe('event:*');
    this.subscriber.on('pmessage', (pattern, channel, message) => {
      const eventType = channel.replace('event:', '');
      const event: DomainEvent = JSON.parse(message) as DomainEvent;
      void this.handleEvent(eventType, event);
    });
  }

  async onModuleDestroy() {
    await this.publisher.quit();
    await this.subscriber.quit();
  }

  async publish(event: DomainEvent): Promise<void> {
    const channel = `event:${event.eventType}`;
    await this.publisher.publish(channel, JSON.stringify(event));
  }

  subscribe(
    eventType: string,
    handler: (event: DomainEvent) => Promise<void>,
  ): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  private async handleEvent(
    eventType: string,
    event: DomainEvent,
  ): Promise<void> {
    const handlers = this.handlers.get(eventType) || [];
    await Promise.all(handlers.map((handler) => handler(event)));
  }
}
