
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from "class-validator";

export class CreateUsuarioDto {
  @ApiProperty({ example: 1 })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  roleId!: number;

  @ApiProperty({ example: "Juan" })
  @IsString()
  @IsNotEmpty()
  @Length(2, 120)
  nombre!: string;

  @ApiProperty({ example: "Pérez" })
  @IsString()
  @IsNotEmpty()
  @Length(2, 120)
  apellido!: string;

  @ApiProperty({ example: "30123456" })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{7,8}$/, {
    message: "El DNI debe tener entre 7 y 8 números",
  })
  dni!: string;

  @ApiProperty({ example: "juan@example.com" })
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  @Length(1, 180)
  email!: string;

  @ApiProperty({ example: "2264123456" })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{8,14}$/, {
    message: "El teléfono debe tener entre 8 y 14 números",
  })
  telefono!: string;

  @ApiPropertyOptional({ example: "2264555555" })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{8,14}$/, {
    message: "El segundo teléfono debe tener entre 8 y 14 números",
  })
  telefono2?: string | null;

  @ApiPropertyOptional({
    example: "juan.secundario@example.com",
  })
  @IsOptional()
  @IsEmail()
  @Length(1, 180)
  email2?: string | null;

  @ApiPropertyOptional({
    example: "Av. San Martín 123, Balcarce",
  })
  @IsOptional()
  @IsString()
  @Length(1, 255)
  domicilio?: string | null;

  @ApiPropertyOptional({
    example: "admin123",
    writeOnly: true,
    description:
      "Opcional. Si no se envía, se genera una contraseña provisoria y se intenta enviar por correo.",
  })
  @IsOptional()
  @IsString()
  @Length(6, 100)
  password?: string;
}
