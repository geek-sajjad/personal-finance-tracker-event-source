import {
  Entity,
  PrimaryColumn,
  Column,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('budget_spending')
@Index(['categoryId', 'month'])
export class BudgetSpending {
  @PrimaryColumn({ type: 'uuid' })
  categoryId: string;

  @PrimaryColumn({ type: 'varchar', length: 7 }) // YYYY-MM format
  month: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  spent: number;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
