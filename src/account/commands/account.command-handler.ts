import { Injectable } from '@nestjs/common';
import { EventStoreService } from '../../common/event-store/event-store.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { Account } from '../domain/account.aggregate';

@Injectable()
export class AccountCommandHandler {
  constructor(
    private readonly eventStore: EventStoreService,
    private readonly eventBus: EventBusService,
  ) {}

  async createAccount(
    accountName?: string,
    initialBalance: number = 0,
  ): Promise<string> {
    const account = Account.create(accountName, initialBalance);
    const events = account.getUncommittedEvents();

    await this.eventStore.appendEvents(account.getId(), 'Account', events, 0);

    // Publish events to event bus
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    account.markEventsAsCommitted();
    return account.getId();
  }

  async depositMoney(
    accountId: string,
    amount: number,
    description?: string,
  ): Promise<void> {
    const account = await this.loadAccount(accountId);
    account.deposit(amount, description);
    await this.saveAccount(account);
  }

  async withdrawMoney(
    accountId: string,
    amount: number,
    description?: string,
  ): Promise<void> {
    const account = await this.loadAccount(accountId);
    account.withdraw(amount, description);
    await this.saveAccount(account);
  }

  async initiateTransfer(
    fromAccountId: string,
    toAccountId: string,
    amount: number,
    description?: string,
  ): Promise<string> {
    const fromAccount = await this.loadAccount(fromAccountId);
    const transferId = fromAccount.initiateTransfer(
      toAccountId,
      amount,
      description,
    );

    const events = fromAccount.getUncommittedEvents();
    await this.eventStore.appendEvents(
      fromAccount.getId(),
      'Account',
      events,
      fromAccount.getVersion() - events.length,
    );

    // Publish events to event bus
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    fromAccount.markEventsAsCommitted();

    // Load and process transfer for destination account
    const toAccount = await this.loadAccount(toAccountId);
    const transferEvent = events.find(
      (e) => e.eventType === 'TransferInitiated',
    );
    if (transferEvent) {
      toAccount.receiveTransfer(
        transferEvent.eventData.transferId,
        fromAccountId,
        amount,
      );
      const toAccountEvents = toAccount.getUncommittedEvents();
      await this.eventStore.appendEvents(
        toAccount.getId(),
        'Account',
        toAccountEvents,
        toAccount.getVersion() - toAccountEvents.length,
      );

      for (const event of toAccountEvents) {
        await this.eventBus.publish(event);
      }

      toAccount.markEventsAsCommitted();
    }

    return transferId;
  }

  async completeTransfer(transferId: string, accountId: string): Promise<void> {
    const account = await this.loadAccount(accountId);
    account.completeTransfer(transferId);
    await this.saveAccount(account);
  }

  private async loadAccount(accountId: string): Promise<Account> {
    const events = await this.eventStore.getEvents(accountId, 'Account');
    const account = new Account(accountId);
    account.loadFromHistory(events);
    return account;
  }

  private async saveAccount(account: Account): Promise<void> {
    const events = account.getUncommittedEvents();
    if (events.length === 0) {
      return;
    }

    await this.eventStore.appendEvents(
      account.getId(),
      'Account',
      events,
      account.getVersion() - events.length,
    );

    // Publish events to event bus
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    account.markEventsAsCommitted();
  }
}
