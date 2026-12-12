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

  @ApiProperty({ example: 1, description: "Plan de pago seleccionado" })
  @IsInt()
  @Min(1)
  planesPagoId!: number;

  @ApiPropertyOptional({
    example: 1,
    description: "Vendedor (por defecto, el usuario logueado)",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  vendedorId?: number;

  @ApiProperty({ example: 2000, description: "Importe de la reserva" })
  @IsNumber()
  @Min(0.01)
  monto!: number;

  @ApiProperty({ example: "2026-10-18" })
  @IsDateString()
  fechaReserva!: string;

  @ApiProperty({ example: "2026-11-18" })
  @IsDateString()
  vencimiento!: string;

  @ApiPropertyOptional({ example: "Reserva con seña de US$ 2.000" })
  @IsOptional()
  @IsString()
  observaciones?: string | null;
}
