import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('events')
@Index(['aggregateId', 'aggregateType'])
export class EventEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  aggregateId: string;

  @Column({ type: 'varchar', length: 255 })
  aggregateType: string;

  @Column({ type: 'varchar', length: 255 })
  eventType: string;

  @Column({ type: 'jsonb' })
  eventData: Record<string, any>;

  @Column({ type: 'int' })
  version: number;

  @CreateDateColumn({ type: 'timestamp' })
  timestamp: Date;
}
