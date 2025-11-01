import {
  Controller,
  Get,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { AccountQueryService } from './account.query.service';

@ApiTags('Accounts - Queries')
@Controller('accounts')
export class AccountQueryController {
  constructor(private readonly queryService: AccountQueryService) {}

  @Get(':id/balance')
  @ApiOperation({ summary: 'Get account balance' })
  @ApiParam({ name: 'id', description: 'Account ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Account balance retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', format: 'uuid' },
        balance: { type: 'number' },
        accountName: { type: 'string', nullable: true },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @HttpCode(HttpStatus.OK)
  async getAccountBalance(@Param('id') accountId: string) {
    return await this.queryService.getAccountBalance(accountId);
  }

  @Get(':id/transactions')
  @ApiOperation({ summary: 'Get transaction history for an account' })
  @ApiParam({ name: 'id', description: 'Account ID', type: 'string' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Maximum number of transactions to return',
    example: 50,
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Number of transactions to skip',
    example: 0,
  })
  @ApiResponse({
    status: 200,
    description: 'Transaction history retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @HttpCode(HttpStatus.OK)
  async getTransactionHistory(
    @Param('id') accountId: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
  ) {
    return await this.queryService.getTransactionHistory(
      accountId,
      limit,
      offset,
    );
  }

  @Get('transactions/:id')
  @ApiOperation({ summary: 'Get transaction details' })
  @ApiParam({ name: 'id', description: 'Transaction ID', type: 'string' })
  @ApiResponse({
    status: 200,
    description: 'Transaction details retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  @HttpCode(HttpStatus.OK)
  async getTransaction(@Param('id') transactionId: string) {
    return await this.queryService.getTransaction(transactionId);
  }
}
