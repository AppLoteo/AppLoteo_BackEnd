import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export class CreateReservaDto {
  @ApiProperty({ example: 1, description: "Lote a reservar" })
  @IsInt()
  @Min(1)
  loteId!: number;

  @ApiProperty({ example: 1, description: "Cliente que reserva" })
  @IsInt()
  @Min(1)
  clienteId!: number;

  @ApiPropertyOptional({ example: 1, description: "Vendedor (por defecto, el usuario logueado)" })
  @IsOptional()
  @IsInt()
  @Min(1)
  vendedorId?: number;

  @ApiProperty({ example: 2000, description: "Monto tomado como seña, en dólares (US$)" })
  @IsNumber()
  @Min(0)
  monto!: number;

  @ApiPropertyOptional({ example: "2026-10-18" })
  @IsOptional()
  @IsDateString()
  fechaReserva?: string;

  @ApiPropertyOptional({ example: "2026-11-18" })
  @IsOptional()
  @IsDateString()
  vencimiento?: string | null;

  @ApiPropertyOptional({ example: "Reserva con seña de US$ 2.000" })
  @IsOptional()
  @IsString()
  observaciones?: string | null;
}
