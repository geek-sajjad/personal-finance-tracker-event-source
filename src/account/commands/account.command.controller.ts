import {
  Controller,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { AccountCommandHandler } from './account.command-handler';
import { CreateAccountDto } from './create-account.command';
import { DepositMoneyDto } from './deposit-money.command';
import { WithdrawMoneyDto } from './withdraw-money.command';
import { InitiateTransferDto } from './initiate-transfer.command';

@ApiTags('Accounts - Commands')
@Controller('accounts')
export class AccountCommandController {
  constructor(private readonly commandHandler: AccountCommandHandler) {}

  @Post()
  @ApiOperation({ summary: 'Create a new account' })
  @ApiResponse({
    status: 201,
    description: 'Account created successfully',
    schema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @HttpCode(HttpStatus.CREATED)
  async createAccount(@Body() dto: CreateAccountDto) {
    const accountId = await this.commandHandler.createAccount(
      dto.accountName,
      dto.initialBalance || 0,
    );
    return { accountId };
  }

  @Post(':id/deposit')
  @ApiOperation({ summary: 'Deposit money into an account' })
  @ApiParam({ name: 'id', description: 'Account ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Money deposited successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @HttpCode(HttpStatus.OK)
  async depositMoney(
    @Param('id') accountId: string,
    @Body() dto: DepositMoneyDto,
  ) {
    await this.commandHandler.depositMoney(
      accountId,
      dto.amount,
      dto.description,
    );
    return { message: 'Deposit successful' };
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw money from an account' })
  @ApiParam({ name: 'id', description: 'Account ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Money withdrawn successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or insufficient funds',
  })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @HttpCode(HttpStatus.OK)
  async withdrawMoney(
    @Param('id') accountId: string,
    @Body() dto: WithdrawMoneyDto,
  ) {
    await this.commandHandler.withdrawMoney(
      accountId,
      dto.amount,
      dto.description,
    );
    return { message: 'Withdrawal successful' };
  }

  @Post(':id/transfers')
  @ApiOperation({ summary: 'Initiate a transfer between accounts' })
  @ApiParam({ name: 'id', description: 'Source Account ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Transfer initiated successfully',
    schema: {
      type: 'object',
      properties: {
        transferId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or insufficient funds',
  })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @HttpCode(HttpStatus.OK)
  async initiateTransfer(
    @Param('id') fromAccountId: string,
    @Body() dto: InitiateTransferDto,
  ) {
    const transferId = await this.commandHandler.initiateTransfer(
      fromAccountId,
      dto.toAccountId,
      dto.amount,
      dto.description,
    );
    return { transferId };
  }
}
