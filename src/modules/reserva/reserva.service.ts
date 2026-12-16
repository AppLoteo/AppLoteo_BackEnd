import {
  BadRequestException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { Reserva, ReservaEstado } from "./entities/reserva.entity.js";
import { Lote, LoteEstado } from "../lote/entities/lote.entity.js";
import { PlanPago } from "../plan/entities/plan.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { Venta, VentaEstado } from "../venta/entities/venta.entity.js";
import { CreateReservaDto } from "./dto/create-reserva.dto.js";
import { UpdateReservaDto } from "./dto/update-reserva.dto.js";
import { FilterReservaDto } from "./dto/filter-reserva.dto.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import {
  money,
  today,
  truncateMoney,
} from "../../common/utils/helpers.js";

interface DatosEconomicos {
  cantidadCuotas: number;
  interes: number;
  importeInteres: number;
  bonificacionImporte: number;
  bonificacionPorcentaje: number;
  anticipo: number;
  importeFinanciado: number;
  valorCuota: number;
  importeTotalAPagar: number;
}

@Injectable()
export class ReservaService {
  constructor(
    @InjectRepository(Reserva) private readonly reservas: Repository<Reserva>,
    @InjectRepository(Lote) private readonly lotes: Repository<Lote>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(PlanPago) private readonly planes: Repository<PlanPago>,
    private readonly ds: DataSource,
  ) {}

  async findAll(
    q: FilterReservaDto,
    user?: any,
  ): Promise<ResponseDTO<any[]>> {
    const qb = this.reservas
      .createQueryBuilder("r")
      .leftJoinAndSelect("r.cliente", "cliente")
      .leftJoinAndSelect("r.vendedor", "vendedor")
      .leftJoinAndSelect("r.lote", "l")
      .leftJoinAndSelect("l.manzana", "m")
      .leftJoinAndSelect("m.loteo", "lo")
      .leftJoinAndSelect("r.planesPago", "pp")
      .orderBy("r.id", "DESC")
      .skip(q.skip)
      .take(q.limit);

    if (user?.role === "CLIENTE")
      qb.andWhere("r.cliente_id = :clienteId", { clienteId: user.id });
    if (q.dni)
      qb.andWhere("cliente.dni LIKE :dni", { dni: `%${q.dni}%` });
    if (q.cliente)
      qb.andWhere(
        "(cliente.nombre LIKE :cliente OR cliente.apellido LIKE :cliente OR CONCAT(cliente.nombre, ' ', cliente.apellido) LIKE :cliente)",
        { cliente: `%${q.cliente}%` },
      );
    if (q.lote) qb.andWhere("l.nombre LIKE :lote", { lote: `%${q.lote}%` });
    if (q.estado === ReservaEstado.VENCIDA) {
      qb.andWhere("r.estado = :estadoActiva", {
        estadoActiva: ReservaEstado.ACTIVA,
      });
      qb.andWhere("r.vencimiento < :hoy", { hoy: today() });
    } else if (q.estado) {
      qb.andWhere("r.estado = :estado", { estado: q.estado });
    }

    const data = await qb.getMany();
    return {
      statusCode: HttpStatus.OK,
      message: "Reservas obtenidas correctamente",
      data: data.map((r) => this.decorate(r)),
    };
  }

  private decorate(r: Reserva) {
    const precioLote = Number(r.precioLote || 0);
    const monto = Number(r.monto || 0);
    const vencida =
      r.estado === ReservaEstado.ACTIVA &&
      !!r.vencimiento &&
      r.vencimiento < today();
    return {
      ...r,
      monto,
      precioLote,
      estado: vencida ? ReservaEstado.VENCIDA : r.estado,
      valorVentaRestante: money(Math.max(0, precioLote - monto)),
      planesPagoId: r.planesPagoId ?? null,
      planesPago: r.planesPago
        ? {
            id: r.planesPago.id,
            nombre: r.planesPago.nombre,
            cantidadCuotas: Number(r.planesPago.cantidadCuotas || 0),
            interes: Number(r.planesPago.interes || 0),
            bonificaciones: Number(r.planesPago.bonificaciones || 0),
            anticipo: Number(r.planesPago.anticipo || 0),
          }
        : null,
      cantidadCuotas: Number(r.cantidadCuotas || 0),
      interes: Number(r.interes || 0),
      importeInteres: Number(r.importeInteres || 0),
      bonificacionImporte: Number(r.bonificacionImporte || 0),
      bonificacionPorcentaje: Number(r.bonificacionPorcentaje || 0),
      anticipo: Number(r.anticipo || 0),
      importeFinanciado: Number(r.importeFinanciado || 0),
      valorCuota: Number(r.valorCuota || 0),
      importeTotalAPagar: Number(r.importeTotalAPagar || 0),
    };
  }

  private calcularEconomicos(
    precioLista: number,
    montoReserva: number,
    plan: PlanPago,
  ): DatosEconomicos {
    const precio = Number(precioLista || 0);
    const reserva = Number(montoReserva || 0);
    const bonificacionPorcentaje = Number(plan.bonificaciones || 0);
    const bonificacionImporte = money((precio * bonificacionPorcentaje) / 100);
    const interes = Number(plan.interes || 0);
    const anticipo = money(Number(plan.anticipo || 0));
    const baseFinanciable = Math.max(
      0,
      precio - bonificacionImporte - anticipo - reserva,
    );
    const importeInteres = money((baseFinanciable * interes) / 100);
    const importeFinanciado = money(baseFinanciable + importeInteres);
    const cantidadCuotas = Number(plan.cantidadCuotas || 0);
    return {
      cantidadCuotas,
      interes,
      importeInteres,
      bonificacionImporte,
      bonificacionPorcentaje,
      anticipo,
      importeFinanciado,
      valorCuota:
        cantidadCuotas > 0
          ? truncateMoney(importeFinanciado / cantidadCuotas)
          : 0,
      importeTotalAPagar: money(reserva + anticipo + importeFinanciado),
    };
  }

  private async validarLoteDisponible(
    loteId: number,
    options?: { loteActual?: Lote | null; excludeReservaId?: number },
  ): Promise<Lote> {
    const loteActual = options?.loteActual ?? null;
    const lote = loteActual ?? (await this.lotes.findOneBy({ id: loteId }));
    if (!lote) throw new BadRequestException("El lote indicado no existe");
    if (lote.estado === LoteEstado.VENDIDO)
      throw new BadRequestException("El lote ya está vendido");

    // Defensa en BD: no reservar si hay venta activa.
    const ventaActiva = await this.ds.getRepository(Venta).findOne({
      where: { loteId: lote.id, estado: VentaEstado.ACTIVA } as any,
    });
    if (ventaActiva)
      throw new BadRequestException("El lote ya tiene una venta activa");

    // Bloquea solo reservas ACTIVAS no vencidas. Las vencidas deben cancelarse/renovarse,
    // pero no deben permitir doble reserva silenciosa: se informa explícitamente.
    const qb = this.reservas
      .createQueryBuilder("r")
      .where("r.lote_id = :loteId", { loteId: lote.id })
      .andWhere("r.estado IN (:...estados)", {
        estados: [ReservaEstado.ACTIVA, ReservaEstado.VENCIDA],
      });
    if (options?.excludeReservaId) {
      qb.andWhere("r.id <> :excludeId", { excludeId: options.excludeReservaId });
    }
    const reservaConflictiva = await qb.getOne();
    if (reservaConflictiva) {
      const vencida =
        reservaConflictiva.estado === ReservaEstado.VENCIDA ||
        (!!reservaConflictiva.vencimiento && reservaConflictiva.vencimiento < today());
      if (vencida) {
        throw new BadRequestException(
          "El lote tiene una reserva vencida pendiente de cancelación o renovación",
        );
      }
      throw new BadRequestException("El lote ya tiene una reserva activa o vigente");
    }

    return lote;
  }

  async getById(id: number, user?: any): Promise<ResponseDTO<any>> {
    const r = await this.reservas.findOne({
      where: { id },
      relations: [
        "cliente",
        "vendedor",
        "lote",
        "lote.manzana",
        "lote.manzana.loteo",
        "planesPago",
      ],
    });
    if (!r) throw new NotFoundException("Reserva no encontrada");
    if (user?.role === "CLIENTE" && r.clienteId !== user.id)
      throw new BadRequestException("No podés consultar otra reserva");
    return {
      statusCode: HttpStatus.OK,
      message: "Reserva obtenida correctamente",
      data: this.decorate(r),
    };
  }

  async create(dto: CreateReservaDto, user?: any): Promise<ResponseDTO<any>> {
    const cliente = await this.users.findOne({
      where: { id: dto.clienteId },
      relations: ["role"],
    });
    if (!cliente) throw new BadRequestException("El cliente indicado no existe");
    const roleNombre = String((cliente as any).role?.nombre ?? "").toUpperCase();
    if (roleNombre && roleNombre !== "CLIENTE")
      throw new BadRequestException("El usuario seleccionado no es un cliente válido para reservar");

    const plan = await this.planes.findOneBy({ id: dto.planesPagoId });
    if (!plan) throw new BadRequestException("El plan de pago indicado no existe");

    const vendedorId = dto.vendedorId ?? Number(user?.id);
    if (!Number.isInteger(vendedorId) || vendedorId < 1)
      throw new BadRequestException("Debe indicarse un vendedor válido");
    const vendedor = await this.users.findOneBy({ id: vendedorId });
    if (!vendedor) throw new BadRequestException("El vendedor indicado no existe");

    const fechaReserva = dto.fechaReserva ?? today();
    const vencimiento = dto.vencimiento;
    if (Number.isNaN(new Date(`${fechaReserva}T00:00:00`).getTime()))
      throw new BadRequestException("La fecha de reserva es inválida");
    if (Number.isNaN(new Date(`${vencimiento}T00:00:00`).getTime()))
      throw new BadRequestException("La fecha de vencimiento es inválida");
    if (vencimiento < fechaReserva)
      throw new BadRequestException("El vencimiento no puede ser anterior a la fecha de reserva");
    if (vencimiento < today())
      throw new BadRequestException("El vencimiento no puede estar en el pasado");

    const lote = await this.validarLoteDisponible(dto.loteId);
    const precioLote = Number(lote.precio || 0);
    if (precioLote > 0 && Number(dto.monto) > precioLote)
      throw new BadRequestException(
        "El importe de la reserva no puede ser mayor que el precio del lote",
      );

    const economia = this.calcularEconomicos(precioLote, Number(dto.monto), plan);

    const reservaId = await this.ds.transaction(async (m) => {
      const reserva = m.getRepository(Reserva).create({
        loteId: lote.id,
        clienteId: cliente.id,
        vendedorId: vendedor.id,
        planesPagoId: plan.id,
        monto: money(dto.monto),
        precioLote,
        fechaReserva,
        vencimiento: dto.vencimiento,
        observaciones: dto.observaciones ?? null,
        estado: ReservaEstado.ACTIVA,
        ...economia,
      });
      const saved = await m.getRepository(Reserva).save(reserva);
      lote.estado = LoteEstado.RESERVADO;
      await m.getRepository(Lote).save(lote);
      return saved.id;
    });

    return this.getById(reservaId, user);
  }

  async update(
    id: number,
    dto: UpdateReservaDto,
    user?: any,
  ): Promise<ResponseDTO<any>> {
    const r = await this.reservas.findOne({ where: { id } });
    if (!r) throw new NotFoundException("Reserva no encontrada");
    if (r.estado === ReservaEstado.CANCELADA)
      throw new BadRequestException("No se puede modificar una reserva cancelada");

    const clienteId = dto.clienteId ?? r.clienteId;
    const cliente = await this.users.findOneBy({ id: clienteId });
    if (!cliente) throw new BadRequestException("El cliente indicado no existe");

    const loteId = dto.loteId ?? r.loteId;
    const lote = await this.validarLoteDisponible(loteId, {
      loteActual: loteId === r.loteId ? await this.lotes.findOneBy({ id: r.loteId }) : undefined,
      excludeReservaId: r.id,
    });
    const precioLote = Number(lote.precio || 0);
    const monto = money(dto.monto ?? r.monto);
    if (precioLote > 0 && monto > precioLote)
      throw new BadRequestException(
        "El importe de la reserva no puede ser mayor que el precio del lote",
      );

    const planesPagoId = dto.planesPagoId ?? r.planesPagoId;
    const plan = planesPagoId
      ? await this.planes.findOneBy({ id: planesPagoId })
      : null;
    if (planesPagoId && !plan)
      throw new BadRequestException("El plan de pago indicado no existe");

    const economia =
      plan &&
      (dto.planesPagoId !== undefined ||
        dto.monto !== undefined ||
        lote.id !== r.loteId)
        ? this.calcularEconomicos(precioLote, monto, plan)
        : undefined;

    await this.ds.transaction(async (m) => {
      if (lote.id !== r.loteId) {
        const loteAnterior = await m.getRepository(Lote).findOneBy({
          id: r.loteId,
        });
        if (loteAnterior?.estado === LoteEstado.RESERVADO) {
          loteAnterior.estado = LoteEstado.DISPONIBLE;
          await m.getRepository(Lote).save(loteAnterior);
        }
        if (r.estado === ReservaEstado.ACTIVA || r.estado === ReservaEstado.VENCIDA) {
          lote.estado = LoteEstado.RESERVADO;
          await m.getRepository(Lote).save(lote);
        }
      }

      r.clienteId = cliente.id;
      r.loteId = lote.id;
      r.precioLote = precioLote;
      r.monto = monto;
      r.fechaReserva = dto.fechaReserva ?? r.fechaReserva;
      r.vencimiento = dto.vencimiento !== undefined ? dto.vencimiento : r.vencimiento;
      r.observaciones =
        dto.observaciones !== undefined ? dto.observaciones : r.observaciones;
      if (dto.planesPagoId !== undefined) r.planesPagoId = dto.planesPagoId;
      if (economia) Object.assign(r, economia);
      await m.getRepository(Reserva).save(r);
    });

    return this.getById(id, user);
  }

  async cancelar(id: number, user?: any): Promise<ResponseDTO<any>> {
    const r = await this.reservas.findOne({ where: { id } });
    if (!r) throw new NotFoundException("Reserva no encontrada");
    if (
      r.estado !== ReservaEstado.ACTIVA &&
      r.estado !== ReservaEstado.VENCIDA
    )
      throw new BadRequestException(
        "Solo se puede cancelar una reserva que esté en curso o vencida",
      );
    await this.ds.transaction(async (m) => {
      r.estado = ReservaEstado.CANCELADA;
      await m.getRepository(Reserva).save(r);
      const lote = await m.getRepository(Lote).findOneBy({ id: r.loteId });
      if (lote && lote.estado === LoteEstado.RESERVADO) {
        lote.estado = LoteEstado.DISPONIBLE;
        await m.getRepository(Lote).save(lote);
      }
    });
    return this.getById(id, user);
  }

  async remove(id: number): Promise<ResponseDTO> {
    const r = await this.reservas.findOne({ where: { id } });
    if (!r) throw new NotFoundException("Reserva no encontrada");
    if (r.estado === ReservaEstado.ACTIVA)
      throw new BadRequestException(
        "No se puede eliminar una reserva activa; primero debe cancelarse",
      );
    try {
      await this.reservas.softRemove(r);
      return {
        statusCode: HttpStatus.OK,
        message: "Reserva eliminada correctamente",
      };
    } catch {
      throw new InternalServerErrorException(
        "No se puede eliminar la reserva porque tiene registros relacionados",
      );
    }
  }
}
