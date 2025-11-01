import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventStoreModule } from '../common/event-store/event-store.module';
import { EventBusModule } from '../common/event-bus/event-bus.module';
import { AccountCommandController } from './commands/account.command.controller';
import { AccountCommandHandler } from './commands/account.command-handler';
import { AccountQueryController } from './queries/account.query.controller';
import { AccountQueryService } from './queries/account.query.service';
import { AccountReadModelHandler } from './read-models/account-read-model.handler';
import { AccountBalance } from './read-models/account-balance.entity';
import { TransactionHistory } from './read-models/transaction-history.entity';

@Module({
  imports: [
    EventStoreModule,
    EventBusModule,
    TypeOrmModule.forFeature([AccountBalance, TransactionHistory]),
  ],
  controllers: [AccountCommandController, AccountQueryController],
  providers: [
    AccountCommandHandler,
    AccountQueryService,
    AccountReadModelHandler,
  ],
})
export class AccountModule {}
