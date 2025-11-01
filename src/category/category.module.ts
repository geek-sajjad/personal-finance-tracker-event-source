import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventStoreModule } from '../common/event-store/event-store.module';
import { EventBusModule } from '../common/event-bus/event-bus.module';
import { CategoryCommandController } from './commands/category.command.controller';
import { CategoryCommandHandler } from './commands/category.command-handler';
import { CategoryQueryController } from './queries/category.query.controller';
import { CategoryQueryService } from './queries/category.query.service';
import { CategoryReadModelHandler } from './read-models/category-read-model.handler';
import { CategoryEntity } from './read-models/category.entity';

@Module({
  imports: [
    EventStoreModule,
    EventBusModule,
    TypeOrmModule.forFeature([CategoryEntity]),
  ],
  controllers: [CategoryCommandController, CategoryQueryController],
  providers: [
    CategoryCommandHandler,
    CategoryQueryService,
    CategoryReadModelHandler,
  ],
})
export class CategoryModule {}
