import { Injectable } from '@nestjs/common';
import { EventStoreService } from '../../common/event-store/event-store.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { Category } from '../domain/category.aggregate';

@Injectable()
export class CategoryCommandHandler {
  constructor(
    private readonly eventStore: EventStoreService,
    private readonly eventBus: EventBusService,
  ) {}

  async createCategory(
    name: string,
    description?: string,
    color?: string,
  ): Promise<string> {
    const category = Category.create(name, description, color);
    const events = category.getUncommittedEvents();

    await this.eventStore.appendEvents(category.getId(), 'Category', events, 0);

    for (const event of events) {
      await this.eventBus.publish(event);
    }

    category.markEventsAsCommitted();
    return category.getId();
  }

  async updateCategory(
    categoryId: string,
    name?: string,
    description?: string,
    color?: string,
  ): Promise<void> {
    const category = await this.loadCategory(categoryId);
    category.update(name, description, color);
    await this.saveCategory(category);
  }

  private async loadCategory(categoryId: string): Promise<Category> {
    const events = await this.eventStore.getEvents(categoryId, 'Category');
    const category = new Category(categoryId);
    category.loadFromHistory(events);
    return category;
  }

  private async saveCategory(category: Category): Promise<void> {
    const events = category.getUncommittedEvents();
    if (events.length === 0) {
      return;
    }

    await this.eventStore.appendEvents(
      category.getId(),
      'Category',
      events,
      category.getVersion() - events.length,
    );

    for (const event of events) {
      await this.eventBus.publish(event);
    }

    category.markEventsAsCommitted();
  }
}
