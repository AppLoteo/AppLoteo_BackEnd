import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Min,
  MaxLength,
} from "class-validator";

export class CreateManzanaDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: "El loteo debe ser un número entero." })
  @Min(1, { message: "Debés seleccionar un loteo válido." })
  loteoId!: number;

  @ApiProperty({ example: "Manzana A" })
  @IsString({ message: "El nombre de la manzana debe ser texto." })
  @IsNotEmpty({ message: "Ingresá el nombre de la manzana." })
  @Length(1, 100, {
    message: "El nombre de la manzana debe tener entre 1 y 100 caracteres.",
  })
  nombre!: string;

  @ApiPropertyOptional({ example: "I" })
  @IsOptional()
  @IsString({ message: "La circunscripción debe ser texto." })
  circunscripcion?: string | null;

  @ApiPropertyOptional({ example: "E" })
  @IsOptional()
  @IsString({ message: "La sección debe ser texto." })
  seccion?: string | null;

  @ApiPropertyOptional({ example: "70" })
  @IsOptional()
  @IsString({ message: "La quinta debe ser texto." })
  quinta?: string | null;

  @ApiPropertyOptional({ example: "55" })
  @IsOptional()
  @IsString({ message: "La parcela debe ser texto." })
  parcela?: string | null;

  @ApiProperty({ example: "Calle 48" })
  @IsString({ message: "La calle par 1 debe ser texto." })
  @IsNotEmpty({ message: "Ingresá la calle par 1." })
  @MaxLength(50, {
    message: "La calle par 1 no puede superar los 50 caracteres.",
  })
  callePar1!: string;

  @ApiProperty({ example: "Calle 50" })
  @IsString({ message: "La calle par 2 debe ser texto." })
  @IsNotEmpty({ message: "Ingresá la calle par 2." })
  @MaxLength(50, {
    message: "La calle par 2 no puede superar los 50 caracteres.",
  })
  callePar2!: string;

  @ApiProperty({ example: "Calle 61" })
  @IsString({ message: "La calle impar 1 debe ser texto." })
  @IsNotEmpty({ message: "Ingresá la calle impar 1." })
  @MaxLength(50, {
    message: "La calle impar 1 no puede superar los 50 caracteres.",
  })
  calleImpar1!: string;

  @ApiProperty({ example: "Calle 63" })
  @IsString({ message: "La calle impar 2 debe ser texto." })
  @IsNotEmpty({ message: "Ingresá la calle impar 2." })
  @MaxLength(50, {
    message: "La calle impar 2 no puede superar los 50 caracteres.",
  })
  calleImpar2!: string;
}
