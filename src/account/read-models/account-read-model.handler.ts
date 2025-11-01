import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { DomainEvent } from '../../common/domain/domain-event.interface';
import { AccountBalance } from './account-balance.entity';
import { TransactionHistory } from './transaction-history.entity';
import { Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { AccountCreatedEvent } from '../domain/events/account-created.event';
import { MoneyDepositedEvent } from '../domain/events/money-deposited.event';
import { MoneyWithdrawnEvent } from '../domain/events/money-withdrawn.event';
import { TransferInitiatedEvent } from '../domain/events/transfer-initiated.event';
import { TransferCompletedEvent } from '../domain/events/transfer-completed.event';

@Injectable()
export class AccountReadModelHandler implements OnModuleInit {
  constructor(
    @InjectRepository(AccountBalance)
    private readonly accountBalanceRepository: Repository<AccountBalance>,
    @InjectRepository(TransactionHistory)
    private readonly transactionHistoryRepository: Repository<TransactionHistory>,
    private readonly eventBus: EventBusService,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  onModuleInit() {
    // Subscribe to all account-related events
    this.eventBus.subscribe('AccountCreated', (event) =>
      this.handleAccountCreated(event),
    );
    this.eventBus.subscribe('MoneyDeposited', (event) =>
      this.handleMoneyDeposited(event),
    );
    this.eventBus.subscribe('MoneyWithdrawn', (event) =>
      this.handleMoneyWithdrawn(event),
    );
    this.eventBus.subscribe('TransferInitiated', (event) =>
      this.handleTransferInitiated(event),
    );
    this.eventBus.subscribe('TransferCompleted', (event) =>
      this.handleTransferCompleted(event),
    );
  }

  private async handleAccountCreated(event: DomainEvent): Promise<void> {
    const eventData = (event as AccountCreatedEvent).eventData;
    const accountBalance = new AccountBalance();
    accountBalance.accountId = event.aggregateId;
    accountBalance.balance = eventData.initialBalance || 0;
    accountBalance.accountName = eventData.accountName;

    await this.accountBalanceRepository.save(accountBalance);

    // Update cache
    await this.updateBalanceCache(event.aggregateId, accountBalance.balance);
  }

  private async handleMoneyDeposited(event: DomainEvent): Promise<void> {
    const eventData = (event as MoneyDepositedEvent).eventData;
    // Update account balance
    await this.updateAccountBalance(event.aggregateId, eventData.amount, 'add');

    // Create transaction record
    const transaction = new TransactionHistory();
    transaction.accountId = event.aggregateId;
    transaction.transactionType = 'DEPOSIT';
    transaction.amount = eventData.amount;
    transaction.description = eventData.description;
    transaction.transactionId = eventData.transactionId;
    transaction.timestamp = event.occurredOn;

    await this.transactionHistoryRepository.save(transaction);
  }

  private async handleMoneyWithdrawn(event: DomainEvent): Promise<void> {
    const eventData = (event as MoneyWithdrawnEvent).eventData;
    // Update account balance
    await this.updateAccountBalance(
      event.aggregateId,
      eventData.amount,
      'subtract',
    );

    // Create transaction record
    const transaction = new TransactionHistory();
    transaction.accountId = event.aggregateId;
    transaction.transactionType = 'WITHDRAWAL';
    transaction.amount = eventData.amount;
    transaction.description = eventData.description;
    transaction.transactionId = eventData.transactionId;
    transaction.timestamp = event.occurredOn;

    await this.transactionHistoryRepository.save(transaction);
  }

  private async handleTransferInitiated(event: DomainEvent): Promise<void> {
    const eventData = (event as TransferInitiatedEvent).eventData;
    // Update source account balance
    await this.updateAccountBalance(
      eventData.fromAccountId,
      eventData.amount,
      'subtract',
    );

    // Create transaction record for source account
    const transaction = new TransactionHistory();
    transaction.accountId = eventData.fromAccountId;
    transaction.transactionType = 'TRANSFER_OUT';
    transaction.amount = eventData.amount;
    transaction.description = eventData.description;
    transaction.transferId = eventData.transferId;
    transaction.relatedAccountId = eventData.toAccountId;
    transaction.timestamp = event.occurredOn;

    await this.transactionHistoryRepository.save(transaction);
  }

  private async handleTransferCompleted(event: DomainEvent): Promise<void> {
    const eventData = (event as TransferCompletedEvent).eventData;
    // Update destination account balance (if this event is for receiving account)
    if (eventData.toAccountId === event.aggregateId) {
      await this.updateAccountBalance(
        event.aggregateId,
        eventData.amount,
        'add',
      );

      // Create transaction record for destination account
      const transaction = new TransactionHistory();
      transaction.accountId = event.aggregateId;
      transaction.transactionType = 'TRANSFER_IN';
      transaction.amount = eventData.amount;
      transaction.transferId = eventData.transferId;
      transaction.relatedAccountId = eventData.fromAccountId;
      transaction.timestamp = event.occurredOn;

      await this.transactionHistoryRepository.save(transaction);
    }
  }

  private async updateAccountBalance(
    accountId: string,
    amount: number,
    operation: 'add' | 'subtract',
  ): Promise<void> {
    const accountBalance = await this.accountBalanceRepository.findOne({
      where: { accountId },
    });

    if (!accountBalance) {
      throw new Error(`Account balance not found for account ${accountId}`);
    }

    if (operation === 'add') {
      accountBalance.balance = Number(accountBalance.balance) + amount;
    } else {
      accountBalance.balance = Number(accountBalance.balance) - amount;
    }

    await this.accountBalanceRepository.save(accountBalance);

    // Update cache
    await this.updateBalanceCache(accountId, accountBalance.balance);
  }

  private async updateBalanceCache(
    accountId: string,
    balance: number,
  ): Promise<void> {
    await this.redis.set(
      `account:balance:${accountId}`,
      balance.toString(),
      'EX',
      3600, // 1 hour TTL
    );
  }
}
