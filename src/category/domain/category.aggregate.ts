import { AggregateRoot } from '../../common/aggregates/aggregate-root';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { CategoryCreatedEvent } from './events/category-created.event';
import { CategoryUpdatedEvent } from './events/category-updated.event';

export class Category extends AggregateRoot {
  private name: string;
  private description?: string;
  private color?: string;

  static create(name: string, description?: string, color?: string): Category {
    const category = new Category();
    const event = category.createEvent('CategoryCreated', 'Category', {
      categoryId: category.id,
      name,
      description,
      color,
    });
    category.apply(event);
    return category;
  }

  update(name?: string, description?: string, color?: string): void {
    if (!name && !description && !color) {
      throw new Error('At least one field must be provided for update');
    }

    const eventData: CategoryUpdatedEvent['eventData'] = {
      categoryId: this.id,
    };
    if (name !== undefined) eventData.name = name;
    if (description !== undefined) eventData.description = description;
    if (color !== undefined) eventData.color = color;

    const event = this.createEvent('CategoryUpdated', 'Category', eventData);
    this.apply(event);
  }

  getName(): string {
    return this.name;
  }

  getDescription(): string | undefined {
    return this.description;
  }

  getColor(): string | undefined {
    return this.color;
  }

  protected handle(event: DomainEvent): void {
    switch (event.eventType) {
      case 'CategoryCreated': {
        const eventData = (event as CategoryCreatedEvent).eventData;
        this.name = eventData.name;
        this.description = eventData.description;
        this.color = eventData.color;
        break;
      }

      case 'CategoryUpdated': {
        const eventData = (event as CategoryUpdatedEvent).eventData;
        if (eventData.name !== undefined) {
          this.name = eventData.name;
        }
        if (eventData.description !== undefined) {
          this.description = eventData.description;
        }
        if (eventData.color !== undefined) {
          this.color = eventData.color;
        }
        break;
      }

      default:
        break;
    }
  }
}
