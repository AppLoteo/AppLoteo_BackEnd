import { ApiProperty } from "@nestjs/swagger";
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
} from "class-validator";

export class RegisterClienteDto {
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

  @ApiProperty({ example: "Clave123", writeOnly: true })
  @IsString()
  @IsNotEmpty()
  @Length(6, 100)
  password!: string;
}
