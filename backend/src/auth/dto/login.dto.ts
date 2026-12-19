import { IsEmail, IsString, IsNotEmpty, MinLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * LoginDto — request body for POST /api/v1/auth/login
 *
 * Email and password are required. Optional hospitalId maps the session
 * to the selected hospital/centre on the login screen.
 */
export class LoginDto {
  @ApiProperty({
    description: 'Registered staff email address',
    example: 'audiologist@aiish.in',
    format: 'email',
  })
  @IsEmail({}, { message: 'email must be a valid email address' })
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Account password (minimum 4 characters)',
    example: '1234',
    minLength: 4,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(4, { message: 'password must be at least 4 characters' })
  password!: string;

  @ApiPropertyOptional({
    description: 'Selected Hospital / Centre UUID from the login dropdown',
    example: 'aiish-hospital-seed-id-000000000001',
  })
  @IsOptional()
  @IsString()
  hospitalId?: string;
}
