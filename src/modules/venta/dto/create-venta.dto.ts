import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { VentaEstado } from "../entities/venta.entity.js";

class GaranteDto {
  @ApiProperty({ example: "Ana" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @Matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/, { message: "El nombre solo puede contener letras" })
  nombre!: string;

  @ApiProperty({ example: "Gómez" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @Matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/, { message: "El apellido solo puede contener letras" })
  apellido!: string;

  @ApiProperty({ example: "30123456" })
  @IsString()
  @Matches(/^\d{7,8}$/, { message: "El DNI debe tener entre 7 y 8 dígitos" })
  dni!: string;

  @ApiProperty({ example: "2264000000" })
  @IsString()
  @Matches(/^\d{8,15}$/, { message: "El teléfono debe tener entre 8 y 15 dígitos" })
  telefono!: string;

  @ApiProperty({ example: "Calle 1 123" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  direccion!: string;
}
export class CreateVentaDto {
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) compradorId!: number;
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) loteId!: number;
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  vendedorId?: number;
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  planPagoId?: number | null;
  @ApiPropertyOptional({ example: 1, description: "Reserva de origen" })
  @IsOptional()
  @IsInt()
  @Min(1)
  reservaId?: number | null;
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  pagoMedioId?: number | null;
  @ApiProperty({ example: "2026-10-02" }) @IsDateString() fechaVenta!: string;
  @ApiPropertyOptional({ example: "2026-10-02" })
  @IsOptional()
  @IsDateString()
  fechaBoleto?: string | null;
  @ApiPropertyOptional({
    example: "/api/v1/uploads/1730000000000-boleto.pdf",
    description: "URL del boleto adjunto",
  })
  @IsOptional()
  @IsString()
  boletoUrl?: string | null;
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  reserva?: boolean;
  @ApiPropertyOptional({ example: "2026-10-01" })
  @IsOptional()
  @IsDateString()
  fechaReserva?: string | null;
  @ApiPropertyOptional({
    example: 18000000,
    description: "Se recalcula en el backend a partir del lote",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  precioLista?: number;
  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bonificacionPorcentaje?: number;
  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bonificacionImporte?: number;
  @ApiPropertyOptional({
    example: 18000000,
    description: "Se recalcula en el backend a partir del lote y el plan",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  precioFinal?: number;
  @ApiPropertyOptional({ example: 3600000, description: "Se recalcula como reserva + entrega" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  anticipo?: number;
  @ApiPropertyOptional({
    example: 1000000,
    description: "Importe de entrega ingresado al generar la venta",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  entrega?: number;
  @ApiPropertyOptional({ example: 14400000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  importeFinanciado?: number;
  @ApiPropertyOptional({ example: 36 })
  @IsOptional()
  @IsInt()
  @Min(0)
  cantidadCuotas?: number;
  @ApiPropertyOptional({ example: 0, description: "Interés total sobre el importe financiado, en %" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  interes?: number;
  @ApiPropertyOptional({ example: "20% anticipo + 36 cuotas" })
  @IsOptional()
  @IsString()
  formatoPago?: string | null;
  @ApiPropertyOptional({ enum: VentaEstado })
  @IsOptional()
  @IsEnum(VentaEstado)
  estado?: VentaEstado;
  @ApiPropertyOptional({ example: "2026-11-02" })
  @IsOptional()
  @IsDateString()
  fechaPrimerVencimiento?: string;
  @ApiPropertyOptional({ type: () => GaranteDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GaranteDto)
  garante1?: GaranteDto | null;

  @ApiPropertyOptional({ type: () => GaranteDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GaranteDto)
  garante2?: GaranteDto | null;

  @ApiPropertyOptional({ type: () => GaranteDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GaranteDto)
  garante3?: GaranteDto | null;
}
