import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('transaction_history')
@Index(['accountId', 'timestamp'])
export class TransactionHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  accountId: string;

  @Column({ type: 'varchar', length: 50 })
  transactionType: string; // 'DEPOSIT', 'WITHDRAWAL', 'TRANSFER_OUT', 'TRANSFER_IN'

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description?: string;

  @Column({ type: 'uuid', nullable: true })
  transactionId?: string; // Original transaction ID from event

  @Column({ type: 'uuid', nullable: true })
  transferId?: string; // For transfer transactions

  @Column({ type: 'uuid', nullable: true })
  relatedAccountId?: string; // For transfers

  @Column({ type: 'timestamp' })
  timestamp: Date;
}
