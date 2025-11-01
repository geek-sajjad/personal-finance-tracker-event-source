# Command Side Scaling Guide for High Event Throughput

## Table of Contents
1. [Overview](#overview)
2. [Current Architecture Analysis](#current-architecture-analysis)
3. [Scaling Strategies](#scaling-strategies)
4. [Implementation Patterns](#implementation-patterns)
5. [Database Optimizations](#database-optimizations)
6. [Caching Strategies](#caching-strategies)
7. [Async Patterns](#async-patterns)
8. [Horizontal Scaling](#horizontal-scaling)
9. [Monitoring & Metrics](#monitoring--metrics)
10. [Implementation Roadmap](#implementation-roadmap)

---

## Overview

When dealing with **very high event throughput** in a CQRS/Event Sourcing architecture, the command side needs to scale independently from the query side. This guide provides comprehensive strategies and implementation patterns to scale your command handlers to handle millions of events per day.

### Key Challenges with High Throughput

1. **Event Store Bottleneck**: Single PostgreSQL database handling all writes
2. **Aggregate Loading**: Replaying thousands of events is slow
3. **Concurrency Control**: Version checking creates contention
4. **Event Publishing**: Synchronous publishing blocks command execution
5. **Connection Limits**: Database connection pool exhaustion

---

## Current Architecture Analysis

### Current Bottlenecks

```typescript
// Current flow - Synchronous and sequential
async depositMoney(accountId: string, amount: number) {
  // 1. Load all events (SLOW for aggregates with many events)
  const account = await this.loadAccount(accountId);
  
  // 2. Execute command
  account.deposit(amount);
  
  // 3. Save events with version check (2 DB queries)
  await this.saveAccount(account);
  
  // 4. Publish events sequentially (BLOCKS)
  for (const event of events) {
    await this.eventBus.publish(event);
  }
}
```

**Bottlenecks:**
- ❌ Loading all events every time (no caching)
- ❌ Sequential event publishing (blocks command completion)
- ❌ Two queries for version checking (find + save)
- ❌ No batching or bulk operations
- ❌ Single database instance

---

## Scaling Strategies

### Strategy 1: Aggregate Snapshots (Most Critical)

**Problem:** Loading aggregates with 10,000+ events is extremely slow.

**Solution:** Periodically save aggregate state snapshots.

```
Instead of: Load 10,000 events → Replay all → Execute command
Use:        Load snapshot (version 5000) → Replay events 5001-10000 → Execute command
```

**Benefits:**
- ✅ 10-100x faster aggregate loading
- ✅ Linear time complexity vs exponential
- ✅ Reduces database load

**Implementation:**

```typescript
// src/common/snapshots/aggregate-snapshot.entity.ts
@Entity('aggregate_snapshots')
export class AggregateSnapshot {
  @PrimaryColumn({ type: 'uuid' })
  aggregateId: string;

  @PrimaryColumn({ type: 'varchar', length: 255 })
  aggregateType: string;

  @Column({ type: 'int' })
  version: number; // Snapshot version

  @Column({ type: 'jsonb' })
  state: Record<string, any>; // Serialized aggregate state

  @CreateDateColumn()
  createdAt: Date;
}
```

```typescript
// Enhanced EventStoreService with snapshots
async loadAggregate<T extends AggregateRoot>(
  aggregateId: string,
  aggregateType: string,
  AggregateClass: new (id: string) => T,
): Promise<T> {
  // 1. Try to load latest snapshot
  const snapshot = await this.snapshotRepository.findOne({
    where: { aggregateId, aggregateType },
    order: { version: 'DESC' },
  });

  const aggregate = new AggregateClass(aggregateId);

  if (snapshot) {
    // 2. Restore from snapshot
    aggregate.restoreFromSnapshot(snapshot.state, snapshot.version);
    
    // 3. Load only events after snapshot version
    const events = await this.eventRepository.find({
      where: {
        aggregateId,
        aggregateType,
        version: MoreThan(snapshot.version),
      },
      order: { version: 'ASC' },
    });
    
    aggregate.loadFromHistory(events);
  } else {
    // 4. No snapshot - load all events (fallback)
    const events = await this.getEvents(aggregateId, aggregateType);
    aggregate.loadFromHistory(events);
  }

  return aggregate;
}

// Create snapshot every N events (e.g., every 100 events)
async saveAggregateWithSnapshot(
  aggregate: AggregateRoot,
  snapshotInterval: number = 100,
): Promise<void> {
  const events = aggregate.getUncommittedEvents();
  
  // Save events
  await this.appendEvents(...);
  
  // Create snapshot if needed
  if (aggregate.getVersion() % snapshotInterval === 0) {
    await this.createSnapshot(aggregate);
  }
}
```

### Strategy 2: In-Memory Aggregate Cache

**Problem:** Same aggregate loaded multiple times in short period.

**Solution:** Cache recently loaded aggregates in Redis.

**Benefits:**
- ✅ Avoid database queries for hot aggregates
- ✅ Sub-millisecond aggregate access
- ✅ Reduces database load by 60-80%

**Implementation:**

```typescript
// src/common/cache/aggregate-cache.service.ts
@Injectable()
export class AggregateCacheService {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly eventStore: EventStoreService,
  ) {}

  private getCacheKey(aggregateId: string, aggregateType: string): string {
    return `aggregate:${aggregateType}:${aggregateId}`;
  }

  async getAggregate<T extends AggregateRoot>(
    aggregateId: string,
    aggregateType: string,
    AggregateClass: new (id: string) => T,
  ): Promise<T | null> {
    const cacheKey = this.getCacheKey(aggregateId, aggregateType);
    
    // Try cache first
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      const { state, version } = JSON.parse(cached);
      const aggregate = new AggregateClass(aggregateId);
      aggregate.restoreFromSnapshot(state, version);
      
      // Load events after cached version
      const events = await this.eventStore.getEventsAfterVersion(
        aggregateId,
        aggregateType,
        version,
      );
      aggregate.loadFromHistory(events);
      
      return aggregate;
    }
    
    return null;
  }

  async setAggregate(
    aggregateId: string,
    aggregateType: string,
    aggregate: AggregateRoot,
    ttl: number = 300, // 5 minutes
  ): Promise<void> {
    const cacheKey = this.getCacheKey(aggregateId, aggregateType);
    const cacheValue = {
      state: aggregate.getState(), // Need to implement getState()
      version: aggregate.getVersion(),
    };
    
    await this.redis.setex(
      cacheKey,
      ttl,
      JSON.stringify(cacheValue),
    );
  }

  async invalidateAggregate(
    aggregateId: string,
    aggregateType: string,
  ): Promise<void> {
    const cacheKey = this.getCacheKey(aggregateId, aggregateType);
    await this.redis.del(cacheKey);
  }
}
```

**Usage in Command Handler:**

```typescript
private async loadAccount(accountId: string): Promise<Account> {
  // Try cache first
  const cached = await this.aggregateCache.getAggregate(
    accountId,
    'Account',
    Account,
  );
  
  if (cached) {
    return cached;
  }
  
  // Fallback to database
  const events = await this.eventStore.getEvents(accountId, 'Account');
  const account = new Account(accountId);
  account.loadFromHistory(events);
  
  // Cache for future use
  await this.aggregateCache.setAggregate(accountId, 'Account', account);
  
  return account;
}
```

### Strategy 3: Async Event Publishing

**Problem:** Publishing events synchronously blocks command completion.

**Solution:** Publish events asynchronously using a queue.

**Benefits:**
- ✅ Commands complete faster
- ✅ Better resilience (events retried if publishing fails)
- ✅ Can batch event publishing

**Implementation:**

```typescript
// src/common/event-bus/async-event-publisher.service.ts
@Injectable()
export class AsyncEventPublisherService {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly eventBus: EventBusService,
  ) {}

  // Fire-and-forget event publishing
  async publishAsync(event: DomainEvent): Promise<void> {
    // Add to queue instead of publishing directly
    await this.redis.lpush(
      'event:queue:publish',
      JSON.stringify(event),
    );
  }

  // Batch publish multiple events
  async publishBatchAsync(events: DomainEvent[]): Promise<void> {
    if (events.length === 0) return;
    
    const pipeline = this.redis.pipeline();
    for (const event of events) {
      pipeline.lpush('event:queue:publish', JSON.stringify(event));
    }
    await pipeline.exec();
  }
}

// Worker that processes the queue
@Injectable()
export class EventPublisherWorker implements OnModuleInit {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly eventBus: EventBusService,
  ) {}

  async onModuleInit() {
    // Start background worker
    this.processEventQueue();
  }

  private async processEventQueue(): Promise<void> {
    while (true) {
      try {
        // Batch process (more efficient)
        const events = await this.redis.brpop(
          'event:queue:publish',
          1, // timeout 1 second
        );

        if (events) {
          const event: DomainEvent = JSON.parse(events[1]);
          await this.eventBus.publish(event);
        }
      } catch (error) {
        // Log error and retry
        console.error('Error publishing event:', error);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }
}
```

**Updated Command Handler:**

```typescript
private async saveAccount(account: Account): Promise<void> {
  const events = account.getUncommittedEvents();
  if (events.length === 0) return;

  // Save events (synchronous - critical path)
  await this.eventStore.appendEvents(
    account.getId(),
    'Account',
    events,
    account.getVersion() - events.length,
  );

  // Publish asynchronously (non-blocking)
  await this.asyncEventPublisher.publishBatchAsync(events);

  // Invalidate cache
  await this.aggregateCache.invalidateAggregate(
    account.getId(),
    'Account',
  );

  account.markEventsAsCommitted();
}
```

### Strategy 4: Optimized Event Store Queries

**Problem:** Version checking requires a separate query before insert.

**Solution:** Use database-level optimistic locking and batch inserts.

**Benefits:**
- ✅ Single query for version check + insert
- ✅ Better database utilization
- ✅ Reduced latency

**Implementation:**

```typescript
// Optimized appendEvents using database transactions
async appendEvents(
  aggregateId: string,
  aggregateType: string,
  events: DomainEvent[],
  expectedVersion: number,
): Promise<void> {
  return await this.eventRepository.manager.transaction(
    async (transactionalEntityManager) => {
      // Use SELECT FOR UPDATE to lock the row
      const lastEvent = await transactionalEntityManager.findOne(
        EventEntity,
        {
          where: { aggregateId, aggregateType },
          order: { version: 'DESC' },
          lock: { mode: 'pessimistic_write' },
        },
      );

      if (lastEvent && lastEvent.version !== expectedVersion) {
        throw new Error(
          `Concurrency conflict: expected ${expectedVersion}, found ${lastEvent.version}`,
        );
      }

      // Batch insert all events at once
      const eventEntities = events.map((event, index) => {
        const entity = new EventEntity();
        entity.aggregateId = aggregateId;
        entity.aggregateType = aggregateType;
        entity.eventType = event.eventType;
        entity.eventData = event.eventData;
        entity.version = expectedVersion + index + 1;
        return entity;
      });

      await transactionalEntityManager.save(EventEntity, eventEntities);
    },
  );
}

// Or use UNIQUE constraint for better performance
// Add to EventEntity:
@Unique(['aggregateId', 'aggregateType', 'version'])
export class EventEntity { ... }
```

### Strategy 5: Database Connection Pooling & Read Replicas

**Problem:** Database connection pool exhaustion under high load.

**Solution:** Optimize connection pool and use read replicas for aggregate loading.

**Benefits:**
- ✅ Better resource utilization
- ✅ Offload reads from primary database
- ✅ Better scalability

**Implementation:**

```typescript
// TypeORM configuration (app.module.ts or database config)
TypeOrmModule.forRoot({
  type: 'postgres',
  // Primary (writes)
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  // ... other config
  
  // Connection pool optimization
  extra: {
    max: 100, // Maximum pool size
    min: 10,  // Minimum pool size
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
}),

// Read replica for aggregate loading
TypeOrmModule.forRoot({
  name: 'read', // Named connection
  type: 'postgres',
  host: process.env.DB_READ_REPLICA_HOST, // Read replica
  // ... same config but different host
}),

// Use read replica in EventStoreService
constructor(
  @InjectRepository(EventEntity, 'read') // Use read connection
  private readonly eventReadRepository: Repository<EventEntity>,
  
  @InjectRepository(EventEntity) // Use primary for writes
  private readonly eventWriteRepository: Repository<EventEntity>,
) {}

async getEvents(...): Promise<DomainEvent[]> {
  // Use read replica
  return await this.eventReadRepository.find({ ... });
}

async appendEvents(...): Promise<void> {
  // Use primary for writes
  await this.eventWriteRepository.save(...);
}
```

### Strategy 6: Database Partitioning

**Problem:** Single events table becomes very large.

**Solution:** Partition events table by time or aggregate type.

**Benefits:**
- ✅ Better query performance
- ✅ Easier archiving
- ✅ Parallel processing

**SQL Migration:**

```sql
-- Partition events table by month
CREATE TABLE events (
  id UUID PRIMARY KEY,
  aggregate_id UUID NOT NULL,
  aggregate_type VARCHAR(255) NOT NULL,
  event_type VARCHAR(255) NOT NULL,
  event_data JSONB NOT NULL,
  version INT NOT NULL,
  timestamp TIMESTAMP NOT NULL
) PARTITION BY RANGE (timestamp);

-- Create partitions
CREATE TABLE events_2024_01 PARTITION OF events
  FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');

CREATE TABLE events_2024_02 PARTITION OF events
  FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- Indexes on partition
CREATE INDEX idx_events_2024_01_aggregate 
  ON events_2024_01(aggregate_id, aggregate_type, version);
```

### Strategy 7: Command Queue Pattern (Horizontal Scaling)

**Problem:** Single application instance can't handle all load.

**Solution:** Use command queue with multiple worker instances.

**Architecture:**

```
Client → API Gateway → Command Queue (Redis) → Worker Pool → Event Store
                                                              ↓
                                                          Event Bus
```

**Benefits:**
- ✅ Horizontal scaling (add more workers)
- ✅ Load balancing
- ✅ Resilience (failed commands retried)

**Implementation:**

```typescript
// Command Queue Service
@Injectable()
export class CommandQueueService {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async enqueueCommand<T>(command: Command<T>): Promise<string> {
    const commandId = uuidv4();
    const queueName = `command:queue:${command.type}`;
    
    await this.redis.lpush(
      queueName,
      JSON.stringify({ commandId, ...command }),
    );
    
    return commandId;
  }

  async dequeueCommand(queueName: string): Promise<Command | null> {
    const result = await this.redis.brpop(queueName, 5);
    if (result) {
      return JSON.parse(result[1]);
    }
    return null;
  }
}

// Command Worker
@Injectable()
export class CommandWorker implements OnModuleInit {
  constructor(
    private readonly commandQueue: CommandQueueService,
    private readonly accountCommandHandler: AccountCommandHandler,
  ) {}

  async onModuleInit() {
    // Start multiple workers
    for (let i = 0; i < 10; i++) {
      this.processCommands();
    }
  }

  private async processCommands(): Promise<void> {
    while (true) {
      try {
        const command = await this.commandQueue.dequeueCommand(
          'command:queue:account',
        );
        
        if (command) {
          await this.executeCommand(command);
        }
      } catch (error) {
        // Retry logic
        console.error('Command execution failed:', error);
      }
    }
  }

  private async executeCommand(command: Command): Promise<void> {
    switch (command.type) {
      case 'DepositMoney':
        await this.accountCommandHandler.depositMoney(
          command.accountId,
          command.amount,
        );
        break;
      // ... other commands
    }
  }
}

// Updated Controller - Enqueue instead of direct execution
@Controller('accounts')
export class AccountCommandController {
  constructor(
    private readonly commandQueue: CommandQueueService,
  ) {}

  @Post(':id/deposit')
  async depositMoney(
    @Param('id') accountId: string,
    @Body() dto: DepositMoneyDto,
  ) {
    const commandId = await this.commandQueue.enqueueCommand({
      type: 'DepositMoney',
      accountId,
      amount: dto.amount,
    });
    
    return { commandId, status: 'queued' };
  }
}
```

---

## Implementation Patterns

### Pattern 1: Optimized Aggregate Loading

```typescript
// Enhanced loadAccount with all optimizations
private async loadAccount(accountId: string): Promise<Account> {
  // 1. Try cache (fastest - <1ms)
  const cached = await this.aggregateCache.getAggregate(
    accountId,
    'Account',
    Account,
  );
  if (cached) return cached;

  // 2. Try snapshot + events (medium - ~10-50ms)
  const snapshot = await this.snapshotRepository.findOne({
    where: { aggregateId: accountId, aggregateType: 'Account' },
    order: { version: 'DESC' },
  });

  const account = new Account(accountId);
  
  if (snapshot) {
    account.restoreFromSnapshot(snapshot.state, snapshot.version);
    const events = await this.eventStore.getEventsAfterVersion(
      accountId,
      'Account',
      snapshot.version,
    );
    account.loadFromHistory(events);
  } else {
    // 3. Fallback: load all events (slowest - ~100-500ms)
    const events = await this.eventStore.getEvents(accountId, 'Account');
    account.loadFromHistory(events);
  }

  // Cache for future requests
  await this.aggregateCache.setAggregate(accountId, 'Account', account);
  
  return account;
}
```

### Pattern 2: Batch Event Operations

```typescript
// Process multiple commands in batch
async processBatchCommands(
  commands: Array<{ accountId: string; amount: number }>,
): Promise<void> {
  // Group by accountId to load once
  const accountIds = [...new Set(commands.map(c => c.accountId))];
  
  // Batch load all accounts
  const accounts = await Promise.all(
    accountIds.map(id => this.loadAccount(id)),
  );
  
  const accountMap = new Map(
    accounts.map(acc => [acc.getId(), acc]),
  );

  // Execute all commands
  for (const cmd of commands) {
    const account = accountMap.get(cmd.accountId);
    account.deposit(cmd.amount);
  }

  // Batch save all accounts
  await Promise.all(
    Array.from(accountMap.values()).map(acc => this.saveAccount(acc)),
  );
}
```

### Pattern 3: Circuit Breaker for Database

```typescript
// Prevent database overload
@Injectable()
export class CircuitBreakerService {
  private failures = 0;
  private lastFailureTime: number = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > 60000) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= 5) {
      this.state = 'OPEN';
    }
  }
}
```

---

## Database Optimizations

### 1. Indexing Strategy

```sql
-- Composite index for common queries
CREATE INDEX idx_events_aggregate_version 
  ON events(aggregate_id, aggregate_type, version);

-- Index for time-based queries
CREATE INDEX idx_events_timestamp 
  ON events(timestamp DESC);

-- Partial index for active aggregates
CREATE INDEX idx_events_recent 
  ON events(aggregate_id, aggregate_type, version)
  WHERE timestamp > NOW() - INTERVAL '30 days';
```

### 2. JSONB Indexing

```sql
-- GIN index for JSONB queries
CREATE INDEX idx_events_event_data_gin 
  ON events USING GIN (event_data);

-- Query example:
SELECT * FROM events 
WHERE event_data @> '{"transactionType": "DEPOSIT"}'::jsonb;
```

### 3. Vacuum and Maintenance

```sql
-- Auto-vacuum configuration (postgresql.conf)
autovacuum_vacuum_scale_factor = 0.05
autovacuum_analyze_scale_factor = 0.02

-- Manual vacuum for high-traffic tables
VACUUM ANALYZE events;
```

---

## Caching Strategies

### Multi-Level Caching

```
Level 1: In-Memory (Node.js process) - Fastest, limited size
Level 2: Redis - Fast, distributed
Level 3: Database - Slowest, persistent
```

**Implementation:**

```typescript
@Injectable()
export class MultiLevelCacheService {
  private memoryCache = new Map<string, { data: any; expiry: number }>();
  
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly eventStore: EventStoreService,
  ) {}

  async get<T>(key: string): Promise<T | null> {
    // L1: Memory cache
    const memory = this.memoryCache.get(key);
    if (memory && memory.expiry > Date.now()) {
      return memory.data;
    }

    // L2: Redis cache
    const redisData = await this.redis.get(key);
    if (redisData) {
      const data = JSON.parse(redisData);
      // Populate L1
      this.memoryCache.set(key, {
        data,
        expiry: Date.now() + 60000, // 1 minute
      });
      return data;
    }

    return null;
  }
}
```

---

## Async Patterns

### 1. Outbox Pattern (Eventual Consistency)

**Problem:** Events must be published, but publishing might fail.

**Solution:** Store events in an "outbox" table, then publish via worker.

```typescript
@Entity('event_outbox')
export class EventOutbox {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  eventId: string;

  @Column({ type: 'jsonb' })
  event: DomainEvent;

  @Column({ type: 'boolean', default: false })
  published: boolean;

  @CreateDateColumn()
  createdAt: Date;
}

// Save to outbox in same transaction
async saveAccount(account: Account): Promise<void> {
  await this.eventRepository.manager.transaction(async (tx) => {
    // Save events
    await tx.save(EventEntity, events);
    
    // Save to outbox
    const outboxEvents = events.map(event => ({
      eventId: event.eventId,
      event,
      published: false,
    }));
    await tx.save(EventOutbox, outboxEvents);
  });
}

// Worker publishes from outbox
async publishOutboxEvents(): Promise<void> {
  const unpublished = await this.outboxRepository.find({
    where: { published: false },
    take: 100,
  });

  for (const outbox of unpublished) {
    try {
      await this.eventBus.publish(outbox.event);
      outbox.published = true;
      await this.outboxRepository.save(outbox);
    } catch (error) {
      // Retry later
    }
  }
}
```

---

## Horizontal Scaling

### Architecture for Multiple Instances

```
                    ┌─────────────────┐
                    │   Load Balancer │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
   ┌────▼────┐         ┌─────▼─────┐       ┌─────▼─────┐
   │  API    │         │   API     │       │   API     │
   │Instance │         │ Instance  │       │ Instance  │
   │   1     │         │    2      │       │    3      │
   └────┬────┘         └─────┬─────┘       └─────┬─────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  Command Queue  │
                    │     (Redis)     │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
   ┌────▼────┐         ┌─────▼─────┐       ┌─────▼─────┐
   │ Worker  │         │  Worker  │       │  Worker   │
   │    1    │         │    2     │       │    3      │
   └────┬────┘         └─────┬─────┘       └─────┬─────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  Event Store    │
                    │  (PostgreSQL)   │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │   Event Bus     │
                    │     (Redis)     │
                    └─────────────────┘
```

**Key Points:**
- API instances handle HTTP requests and enqueue commands
- Worker instances process commands independently
- Each instance can scale independently
- Use Redis for shared state (queue, cache)

---

## Monitoring & Metrics

### Key Metrics to Track

1. **Command Throughput**
   - Commands per second
   - Events per second
   - Queue depth

2. **Latency**
   - Command execution time
   - Aggregate load time
   - Event save time

3. **Error Rates**
   - Concurrency conflicts
   - Database errors
   - Cache misses

4. **Resource Usage**
   - Database connections
   - Redis memory
   - CPU/Memory per instance

**Implementation:**

```typescript
@Injectable()
export class MetricsService {
  private commandCounter = new Counter();
  private latencyHistogram = new Histogram();

  recordCommand(commandType: string, duration: number): void {
    this.commandCounter.inc({ type: commandType });
    this.latencyHistogram.observe({ type: commandType }, duration);
  }
}
```

---

## Implementation Roadmap

### Phase 1: Quick Wins (1-2 weeks)
1. ✅ Implement aggregate caching (Redis)
2. ✅ Add connection pooling optimization
3. ✅ Make event publishing async
4. ✅ Add database indexes

**Expected Improvement:** 2-3x throughput increase

### Phase 2: Core Optimizations (2-3 weeks)
1. ✅ Implement aggregate snapshots
2. ✅ Optimize event store queries (transaction-based)
3. ✅ Add read replicas for aggregate loading
4. ✅ Implement batch operations

**Expected Improvement:** 5-10x throughput increase

### Phase 3: Advanced Scaling (3-4 weeks)
1. ✅ Implement command queue pattern
2. ✅ Database partitioning
3. ✅ Outbox pattern for guaranteed delivery
4. ✅ Circuit breakers and resilience patterns

**Expected Improvement:** 20-50x throughput increase

### Phase 4: Production Hardening (2-3 weeks)
1. ✅ Monitoring and alerting
2. ✅ Performance testing
3. ✅ Load testing
4. ✅ Documentation

---

## Summary

### Key Takeaways

1. **Aggregate Snapshots**: Critical for aggregates with many events
2. **Caching**: Dramatically reduces database load
3. **Async Publishing**: Faster command completion
4. **Horizontal Scaling**: Command queue enables unlimited scaling
5. **Database Optimization**: Partitioning, indexing, read replicas

### Expected Performance Gains

| Strategy | Throughput Gain | Implementation Effort |
|----------|----------------|----------------------|
| Aggregate Caching | 2-3x | Low |
| Async Publishing | 1.5-2x | Low |
| Aggregate Snapshots | 5-10x | Medium |
| Command Queue | 10-20x | High |
| Database Partitioning | 2-3x | Medium |
| Read Replicas | 1.5-2x | Low |

**Combined Expected Improvement: 50-100x throughput increase**

---

## Next Steps

1. Start with Phase 1 optimizations (quick wins)
2. Monitor metrics and identify bottlenecks
3. Gradually implement Phase 2 and Phase 3
4. Load test at each phase
5. Adjust based on actual usage patterns

Happy scaling! 🚀

