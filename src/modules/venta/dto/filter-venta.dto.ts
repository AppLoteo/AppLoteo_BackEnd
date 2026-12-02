import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";
import { PaginationDto } from "../../../common/dto/pagination.dto.js";
import { VentaEstado } from "../entities/venta.entity.js";

export class FilterVentaDto extends PaginationDto {
  @ApiPropertyOptional({ description: "DNI del comprador" })
  @IsOptional()
  @IsString()
  dni?: string;

  @ApiPropertyOptional({ description: "Nombre o apellido del comprador" })
  @IsOptional()
  @IsString()
  cliente?: string;

  @ApiPropertyOptional({ description: "Nombre del lote o de la manzana" })
  @IsOptional()
  @IsString()
  lote?: string;

  @ApiPropertyOptional({ enum: VentaEstado })
  @IsOptional()
  @IsIn(Object.values(VentaEstado))
  estado?: VentaEstado;
}
