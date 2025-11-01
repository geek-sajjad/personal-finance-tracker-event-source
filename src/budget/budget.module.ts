import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventStoreModule } from '../common/event-store/event-store.module';
import { EventBusModule } from '../common/event-bus/event-bus.module';
import { BudgetCommandController } from './commands/budget.command.controller';
import { BudgetCommandHandler } from './commands/budget.command-handler';
import { BudgetQueryController } from './queries/budget.query.controller';
import { BudgetQueryService } from './queries/budget.query.service';
import { BudgetReadModelHandler } from './read-models/budget-read-model.handler';
import { BudgetEntity } from './read-models/budget.entity';
import { BudgetSpending } from './read-models/budget-spending.entity';

@Module({
  imports: [
    EventStoreModule,
    EventBusModule,
    TypeOrmModule.forFeature([BudgetEntity, BudgetSpending]),
  ],
  controllers: [BudgetCommandController, BudgetQueryController],
  providers: [BudgetCommandHandler, BudgetQueryService, BudgetReadModelHandler],
})
export class BudgetModule {}
