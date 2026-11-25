import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";
import { PaginationDto } from "../../../common/dto/pagination.dto.js";
import { ReservaEstado } from "../entities/reserva.entity.js";

export class FilterReservaDto extends PaginationDto {
  @ApiPropertyOptional({ description: "DNI del cliente" })
  @IsOptional()
  @IsString()
  dni?: string;

  @ApiPropertyOptional({ description: "Nombre o apellido del cliente" })
  @IsOptional()
  @IsString()
  cliente?: string;

  @ApiPropertyOptional({ description: "Nombre del lote" })
  @IsOptional()
  @IsString()
  lote?: string;

  @ApiPropertyOptional({ enum: ReservaEstado })
  @IsOptional()
  @IsIn(Object.values(ReservaEstado))
  estado?: ReservaEstado;
}
