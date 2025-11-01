import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WithdrawMoneyDto {
  @ApiProperty({
    description: 'Amount to withdraw',
    minimum: 0.01,
    example: 100,
  })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'Optional description for the withdrawal',
    required: false,
    example: 'Grocery shopping',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
