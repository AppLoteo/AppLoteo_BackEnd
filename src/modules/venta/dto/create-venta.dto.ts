import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsObject,
  IsString,
  Min,
} from "class-validator";
import { VentaEstado } from "../entities/venta.entity.js";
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
  @ApiPropertyOptional({
    type: "object",
    additionalProperties: true,
    example: {
      nombre: "Ana",
      apellido: "Gómez",
      dni: "30123456",
      telefono: "2264000000",
      email: "ana@example.com",
      domicilio: "Calle 1",
    },
  })
  @IsOptional()
  @IsObject()
  garante1?: Record<string, unknown> | null;
  @ApiPropertyOptional({
    type: "object",
    additionalProperties: true,
    example: {
      nombre: "Carlos",
      apellido: "Pérez",
      dni: "25123456",
      telefono: "2264111111",
      email: "carlos@example.com",
      domicilio: "Calle 2",
    },
  })
  @IsOptional()
  @IsObject()
  garante2?: Record<string, unknown> | null;
  @ApiPropertyOptional({
    type: "object",
    additionalProperties: true,
    example: {
      nombre: "María",
      apellido: "Rodríguez",
      dni: "28123456",
      telefono: "2264222222",
      email: "maria@example.com",
      domicilio: "Calle 3",
    },
  })
  @IsOptional()
  @IsObject()
  garante3?: Record<string, unknown> | null;
}
