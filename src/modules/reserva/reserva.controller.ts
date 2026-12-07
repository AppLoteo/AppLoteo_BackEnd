import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { ReservaService } from "./reserva.service.js";
import { CreateReservaDto } from "./dto/create-reserva.dto.js";
import { UpdateReservaDto } from "./dto/update-reserva.dto.js";
import { FilterReservaDto } from "./dto/filter-reserva.dto.js";
import { AuthGuard } from "../../common/guards/auth.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";
import { Roles } from "../../common/decorators/roles.decorator.js";

@ApiTags("Reservas")
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller("reservas")
export class ReservaController {
  constructor(private readonly service: ReservaService) {}

  @Get()
  @Roles("ADMIN", "VENTA", "COBRANZA", "CLIENTE")
  @ApiOperation({ summary: "Listar reservas" })
  findAll(@Query() q: FilterReservaDto, @Req() req: any) {
    return this.service.findAll(q, req.user);
  }

  @Get(":id")
  @Roles("ADMIN", "VENTA", "COBRANZA", "CLIENTE")
  @ApiOperation({ summary: "Obtener reserva por ID" })
  @ApiParam({ name: "id", type: Number })
  getById(@Param("id", ParseIntPipe) id: number, @Req() req: any) {
    return this.service.getById(id, req.user);
  }

  @Post()
  @Roles("ADMIN", "VENTA")
  @ApiOperation({ summary: "Registrar una reserva (toma una seña en US$)" })
  @ApiBody({ type: CreateReservaDto })
  create(@Body() dto: CreateReservaDto, @Req() req: any) {
    return this.service.create(dto, req.user);
  }

  @Patch(":id")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Modificar una reserva (solo Administrador)" })
  @ApiParam({ name: "id", type: Number })
  @ApiBody({ type: UpdateReservaDto })
  update(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateReservaDto,
    @Req() req: any,
  ) {
    return this.service.update(id, dto, req.user);
  }

  @Patch(":id/cancelar")
  @Roles("ADMIN", "VENTA")
  @ApiOperation({ summary: "Cancelar una reserva (el lote vuelve a Disponible)" })
  cancelar(@Param("id", ParseIntPipe) id: number, @Req() req: any) {
    return this.service.cancelar(id, req.user);
  }

  @Delete(":id")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Eliminar una reserva ya cancelada o convertida" })
  remove(@Param("id", ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
