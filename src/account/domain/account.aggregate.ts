import { AggregateRoot } from '../../common/aggregates/aggregate-root';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { v4 as uuidv4 } from 'uuid';

export class Account extends AggregateRoot {
  private balance: number = 0;
  private accountName?: string;
  private pendingTransfers: Map<
    string,
    { toAccountId: string; amount: number }
  > = new Map();

  static create(accountName?: string, initialBalance: number = 0): Account {
    const account = new Account();
    const event = account.createEvent('AccountCreated', 'Account', {
      accountId: account.id,
      initialBalance,
      accountName,
    });
    account.apply(event);
    return account;
  }

  deposit(amount: number, description?: string): void {
    if (amount <= 0) {
      throw new Error('Deposit amount must be greater than zero');
    }

    const transactionId = uuidv4();
    const event = this.createEvent('MoneyDeposited', 'Account', {
      amount,
      transactionId,
      description,
    });
    this.apply(event);
  }

  withdraw(amount: number, description?: string): void {
    if (amount <= 0) {
      throw new Error('Withdrawal amount must be greater than zero');
    }

    if (this.balance < amount) {
      throw new Error('Insufficient funds');
    }

    const transactionId = uuidv4();
    const event = this.createEvent('MoneyWithdrawn', 'Account', {
      amount,
      transactionId,
      description,
    });
    this.apply(event);
  }

  initiateTransfer(
    toAccountId: string,
    amount: number,
    description?: string,
  ): string {
    if (amount <= 0) {
      throw new Error('Transfer amount must be greater than zero');
    }

    if (this.balance < amount) {
      throw new Error('Insufficient funds for transfer');
    }

    if (toAccountId === this.id) {
      throw new Error('Cannot transfer to the same account');
    }

    const transferId = uuidv4();
    const event = this.createEvent('TransferInitiated', 'Account', {
      transferId,
      fromAccountId: this.id,
      toAccountId,
      amount,
      description,
    });
    this.apply(event);
    return transferId;
  }

  completeTransfer(transferId: string): void {
    const transfer = this.pendingTransfers.get(transferId);
    if (!transfer) {
      throw new Error(`Transfer ${transferId} not found or already completed`);
    }

    const event = this.createEvent('TransferCompleted', 'Account', {
      transferId,
      fromAccountId: this.id,
      toAccountId: transfer.toAccountId,
      amount: transfer.amount,
    });
    this.apply(event);
  }

  receiveTransfer(
    transferId: string,
    fromAccountId: string,
    amount: number,
  ): void {
    if (amount <= 0) {
      throw new Error('Transfer amount must be greater than zero');
    }

    const event = this.createEvent('TransferCompleted', 'Account', {
      transferId,
      fromAccountId,
      toAccountId: this.id,
      amount,
    });
    this.apply(event);
  }

  getBalance(): number {
    return this.balance;
  }

  getAccountName(): string | undefined {
    return this.accountName;
  }

  protected handle(event: DomainEvent): void {
    switch (event.eventType) {
      case 'AccountCreated':
        this.balance = (event.eventData.initialBalance as number) || 0;
        this.accountName = event.eventData.accountName as string;
        break;

      case 'MoneyDeposited':
        this.balance += event.eventData.amount;
        break;

      case 'MoneyWithdrawn':
        this.balance -= event.eventData.amount;
        break;

      case 'TransferInitiated':
        this.balance -= event.eventData.amount;
        this.pendingTransfers.set(event.eventData.transferId, {
          toAccountId: event.eventData.toAccountId as string,
          amount: event.eventData.amount as number,
        });
        break;

      case 'TransferCompleted':
        if (event.eventData.toAccountId === this.id) {
          // Receiving transfer
          this.balance += event.eventData.amount;
        } else {
          // Sending transfer completed
          this.pendingTransfers.delete(event.eventData.transferId);
        }
        break;

      default:
        // Ignore unknown events
        break;
    }
  }
}
