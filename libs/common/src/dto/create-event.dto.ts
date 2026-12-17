import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';

export class CreateEventDto {
  @IsString({ message: 'Title must be string' })
  @IsNotEmpty({ message: 'Title is required' })
  @Matches(/\S/, { message: 'Title must contain non-whitespace characters' })
  @MaxLength(255)
  title!: string;

  @IsString({ message: 'Description must be string' })
  @IsNotEmpty({ message: 'Description is required' })
  @MaxLength(5000)
  description!: string;

  @IsDateString({}, { message: 'Date must be a valid date string' })
  @IsNotEmpty({ message: 'Date is required' })
  date!: string;

  @IsString({ message: 'Location must be a valid string' })
  @IsNotEmpty({ message: 'Location is required' })
  @Matches(/\S/, { message: 'Location must contain non-whitespace characters' })
  @MaxLength(255)
  location!: string;

  @IsInt()
  @Min(1, { message: 'Capacity must be at least 1' })
  @Max(2147483647)
  capacity!: number;

  @IsInt()
  @Min(0, { message: 'Price must be at an least 0' })
  @Max(2147483647)
  @IsOptional()
  price!: number;
}
