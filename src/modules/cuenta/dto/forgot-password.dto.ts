import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty } from "class-validator";

export class ForgotPasswordDto {
  @ApiProperty({ example: "cliente@example.com" })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
