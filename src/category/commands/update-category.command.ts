import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateCategoryDto {
  @ApiProperty({
    description: 'Category name',
    required: false,
    example: 'Groceries',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({
    description: 'Category description',
    required: false,
    example: 'Food and household items',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Category color (hex code)',
    required: false,
    example: '#FF5733',
  })
  @IsOptional()
  @IsString()
  color?: string;
}
