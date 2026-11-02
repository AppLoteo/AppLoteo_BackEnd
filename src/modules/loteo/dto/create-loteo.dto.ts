import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, Length } from "class-validator";

export class CreateLoteoDto {
  @ApiProperty({ example: "Balcarce Norte" })
  @IsString({ message: "El nombre debe ser un texto válido." })
  @IsNotEmpty({ message: "El nombre del loteo es obligatorio." })
  @Length(2, 150, {
    message: "El nombre debe tener entre 2 y 150 caracteres.",
  })
  nombre!: string;

  @ApiProperty({ example: "Loteo residencial" })
  @IsString({ message: "La descripción debe ser un texto válido." })
  @IsNotEmpty({ message: "La descripción del loteo es obligatoria." })
  @Length(2, 255, {
    message: "La descripción debe tener entre 2 y 255 caracteres.",
  })
  descripcion!: string;

  @ApiProperty({ example: "Balcarce, Buenos Aires" })
  @IsString({ message: "La ubicación debe ser un texto válido." })
  @IsNotEmpty({ message: "La ubicación del loteo es obligatoria." })
  @Length(2, 255, {
    message: "La ubicación debe tener entre 2 y 255 caracteres.",
  })
  ubicacion!: string;
}
