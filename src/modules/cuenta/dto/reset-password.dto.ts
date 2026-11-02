import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, Length } from "class-validator";

export class ResetPasswordDto {
  @ApiProperty({ example: "a1b2c3...", description: "Token recibido por mail" })
  @IsNotEmpty()
  @IsString()
  token!: string;

  @ApiProperty({ example: "NuevaClave123", description: "Nueva contraseña" })
  @IsNotEmpty()
  @IsString()
  @Length(6, 100)
  password!: string;
}
