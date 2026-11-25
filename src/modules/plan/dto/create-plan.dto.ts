import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from "class-validator";

export class CreatePlanDto {
  @ApiProperty({ example: "plan24" })
  @IsString()
  @IsNotEmpty()
  @Length(2, 150)
  nombre!: string;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  cantidadCuotas!: number;

  @ApiProperty({ example: 0 })
  @IsNumber()
  @Min(0)
  @Max(1000)
  interes!: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  bonificaciones?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  anticipo?: number;
}
