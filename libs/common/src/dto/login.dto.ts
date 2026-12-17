import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MaxByteLength } from '../validators';

export class LoginDto {
  @IsEmail({}, { message: 'Please provide a valid email' })
  @MaxLength(255)
  email!: string;

  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  @MaxByteLength(72, { message: 'Password must be at most 72 bytes' })
  password!: string;
}
