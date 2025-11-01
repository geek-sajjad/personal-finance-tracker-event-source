import { Module, Global } from '@nestjs/common';
import { EventBusService } from './event-bus.service';
import Redis from 'ioredis';

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: () => {
        return new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          retryStrategy: (times) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
          },
        });
      },
    },
    EventBusService,
  ],
  exports: [EventBusService, 'REDIS_CLIENT'],
})
export class EventBusModule {}
