import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DepositMoneyDto {
  @ApiProperty({
    description: 'Amount to deposit',
    minimum: 0.01,
    example: 500,
  })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'Optional description for the deposit',
    required: false,
    example: 'Salary deposit',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
