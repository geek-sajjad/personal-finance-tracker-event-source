import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateBudgetDto {
  @ApiProperty({
    description: 'Budget amount',
    required: false,
    minimum: 0,
    example: 600,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @ApiProperty({
    description: 'Optional description',
    required: false,
    example: 'Updated monthly grocery budget',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
