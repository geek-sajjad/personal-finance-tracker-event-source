import { IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InitiateTransferDto {
  @ApiProperty({
    description: 'ID of the destination account',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  toAccountId: string;

  @ApiProperty({
    description: 'Amount to transfer',
    minimum: 0.01,
    example: 200,
  })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'Optional description for the transfer',
    required: false,
    example: 'Monthly rent payment',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
