import { IsString, IsNumber, IsOptional, Min, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SetBudgetDto {
  @ApiProperty({
    description: 'Category ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  categoryId: string;

  @ApiProperty({
    description: 'Month in YYYY-MM format',
    example: '2024-01',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}$/, {
    message: 'Month must be in YYYY-MM format',
  })
  month: string;

  @ApiProperty({
    description: 'Budget amount',
    minimum: 0,
    example: 500,
  })
  @IsNumber()
  @Min(0)
  amount: number;

  @ApiProperty({
    description: 'Optional description',
    required: false,
    example: 'Monthly grocery budget',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
