import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('budgets')
@Index(['categoryId', 'month'])
export class BudgetEntity {
  @PrimaryColumn({ type: 'uuid' })
  budgetId: string;

  @Column({ type: 'uuid' })
  @Index()
  categoryId: string;

  @Column({ type: 'varchar', length: 7 }) // YYYY-MM format
  @Index()
  month: string;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
