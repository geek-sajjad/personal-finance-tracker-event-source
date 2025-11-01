import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountBalance } from '../read-models/account-balance.entity';
import { TransactionHistory } from '../read-models/transaction-history.entity';
import { Inject } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class AccountQueryService {
  constructor(
    @InjectRepository(AccountBalance)
    private readonly accountBalanceRepository: Repository<AccountBalance>,
    @InjectRepository(TransactionHistory)
    private readonly transactionHistoryRepository: Repository<TransactionHistory>,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async getAccountBalance(accountId: string): Promise<{
    accountId: string;
    balance: number;
    accountName?: string;
  }> {
    // Try cache first
    const cachedBalance = await this.redis.get(`account:balance:${accountId}`);
    if (cachedBalance !== null) {
      const accountBalance = await this.accountBalanceRepository.findOne({
        where: { accountId },
      });
      return {
        accountId,
        balance: parseFloat(cachedBalance),
        accountName: accountBalance?.accountName,
      };
    }

    // Fallback to database
    const accountBalance = await this.accountBalanceRepository.findOne({
      where: { accountId },
    });

    if (!accountBalance) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    // Update cache
    await this.redis.set(
      `account:balance:${accountId}`,
      accountBalance.balance.toString(),
      'EX',
      3600,
    );

    return {
      accountId: accountBalance.accountId,
      balance: Number(accountBalance.balance),
      accountName: accountBalance.accountName,
    };
  }

  async getTransactionHistory(
    accountId: string,
    limit: number = 50,
    offset: number = 0,
  ): Promise<{
    transactions: TransactionHistory[];
    total: number;
  }> {
    const [transactions, total] =
      await this.transactionHistoryRepository.findAndCount({
        where: { accountId },
        order: { timestamp: 'DESC' },
        take: limit,
        skip: offset,
      });

    return {
      transactions,
      total,
    };
  }

  async getTransaction(transactionId: string): Promise<TransactionHistory> {
    const transaction = await this.transactionHistoryRepository.findOne({
      where: { transactionId },
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction ${transactionId} not found`);
    }

    return transaction;
  }
}
