import { AggregateRoot } from '../../common/aggregates/aggregate-root';
import { DomainEvent } from '../../common/domain/domain-event.interface';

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

    const eventData: any = { categoryId: this.id };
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
      case 'CategoryCreated':
        this.name = event.eventData.name;
        this.description = event.eventData.description;
        this.color = event.eventData.color;
        break;

      case 'CategoryUpdated':
        if (event.eventData.name !== undefined) {
          this.name = event.eventData.name;
        }
        if (event.eventData.description !== undefined) {
          this.description = event.eventData.description;
        }
        if (event.eventData.color !== undefined) {
          this.color = event.eventData.color;
        }
        break;

      default:
        break;
    }
  }
}
