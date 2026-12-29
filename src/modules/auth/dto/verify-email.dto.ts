import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString, Length } from "class-validator";

export class VerifyEmailDto {
  @ApiProperty({ example: "juan@example.com" })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "123456" })
  @IsNotEmpty()
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class ResendVerificationDto {
  @ApiProperty({ example: "juan@example.com" })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
