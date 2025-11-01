import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { CategoryEntity } from './category.entity';

@Injectable()
export class CategoryReadModelHandler implements OnModuleInit {
  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoryRepository: Repository<CategoryEntity>,
    private readonly eventBus: EventBusService,
  ) {}

  async onModuleInit() {
    this.eventBus.subscribe('CategoryCreated', (event) =>
      this.handleCategoryCreated(event),
    );
    this.eventBus.subscribe('CategoryUpdated', (event) =>
      this.handleCategoryUpdated(event),
    );
  }

  private async handleCategoryCreated(event: DomainEvent): Promise<void> {
    const category = new CategoryEntity();
    category.categoryId = event.aggregateId;
    category.name = event.eventData.name;
    category.description = event.eventData.description;
    category.color = event.eventData.color;

    await this.categoryRepository.save(category);
  }

  private async handleCategoryUpdated(event: DomainEvent): Promise<void> {
    const category = await this.categoryRepository.findOne({
      where: { categoryId: event.aggregateId },
    });

    if (!category) {
      throw new Error(`Category ${event.aggregateId} not found in read model`);
    }

    if (event.eventData.name !== undefined) {
      category.name = event.eventData.name;
    }
    if (event.eventData.description !== undefined) {
      category.description = event.eventData.description;
    }
    if (event.eventData.color !== undefined) {
      category.color = event.eventData.color;
    }

    await this.categoryRepository.save(category);
  }
}
