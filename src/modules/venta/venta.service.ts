import {
  BadRequestException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { Venta, VentaEstado } from "./entities/venta.entity.js";
import { Lote, LoteEstado } from "../lote/entities/lote.entity.js";
import { PlanPago } from "../plan/entities/plan.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { Cuota, CuotaEstado } from "../cuota/entities/cuota.entity.js";
import { Reserva, ReservaEstado } from "../reserva/entities/reserva.entity.js";
import { CreateVentaDto } from "./dto/create-venta.dto.js";
import { UpdateVentaDto } from "./dto/update-venta.dto.js";
import { FilterVentaDto } from "./dto/filter-venta.dto.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import {
  addMonths,
  money,
  roundUp2,
  today,
} from "../../common/utils/helpers.js";
import { ensureUpdateData, resolveOrder } from "../../common/utils/crud.js";

@Injectable()
export class VentaService {
  constructor(
    @InjectRepository(Venta) private readonly ventas: Repository<Venta>,
    @InjectRepository(Lote) private readonly lotes: Repository<Lote>,
    @InjectRepository(PlanPago) private readonly planes: Repository<PlanPago>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Cuota) private readonly cuotas: Repository<Cuota>,
    @InjectRepository(Reserva) private readonly reservas: Repository<Reserva>,
    private readonly ds: DataSource,
  ) {}

  async findAll(
    q: FilterVentaDto,
    user?: any,
  ): Promise<ResponseDTO<any[]>> {
    const qb = this.ventas
      .createQueryBuilder("v")
      .leftJoinAndSelect("v.comprador", "comprador")
      .leftJoinAndSelect("v.vendedor", "vendedor")
      .leftJoinAndSelect("v.lote", "l")
      .leftJoinAndSelect("l.manzana", "m")
      .leftJoinAndSelect("m.loteo", "lo")
      .leftJoinAndSelect("v.planPago", "pp")
      .leftJoinAndSelect("v.pagoMedio", "pm")
      .orderBy("v.id", "DESC")
      .skip(q.skip)
      .take(q.limit);
    if (user?.role === "CLIENTE")
      qb.andWhere("v.comprador_id = :compradorId", { compradorId: user.id });
    if (q.dni)
      qb.andWhere("comprador.dni LIKE :dni", { dni: `%${q.dni}%` });
    if (q.cliente)
      qb.andWhere(
        "(comprador.nombre LIKE :cliente OR comprador.apellido LIKE :cliente OR CONCAT(comprador.nombre, ' ', comprador.apellido) LIKE :cliente)",
        { cliente: `%${q.cliente}%` },
      );
    if (q.lote)
      qb.andWhere("(l.nombre LIKE :lote OR m.nombre LIKE :lote)", {
        lote: `%${q.lote}%`,
      });
    if (q.estado) qb.andWhere("v.estado = :estado", { estado: q.estado });
    const data = await qb.getMany();
    return {
      statusCode: HttpStatus.OK,
      message: "Ventas obtenidas correctamente",
      data,
    };
  }

  async getById(id: number, user?: any): Promise<ResponseDTO<any>> {
    const v = await this.ventas.findOne({
      where: { id },
      relations: [
        "comprador",
        "vendedor",
        "lote",
        "lote.manzana",
        "lote.manzana.loteo",
        "planPago",
        "pagoMedio",
      ],
    });
    if (!v) throw new NotFoundException("Venta no encontrada");
    if (user?.role === "CLIENTE" && v.compradorId !== user.id)
      throw new BadRequestException("No podés consultar otra venta");
    const cuotas = await this.cuotas.find({
      where: { ventaId: id },
      order: { numero: "ASC" },
    });
    return {
      statusCode: HttpStatus.OK,
      message: "Venta obtenida correctamente",
      data: { ...v, cuotas },
    };
  }

  async create(dto: CreateVentaDto, user?: any): Promise<ResponseDTO<any>> {
    const comprador = await this.users.findOneBy({ id: dto.compradorId });
    if (!comprador)
      throw new BadRequestException("El comprador indicado no existe");
    const vendedorId = dto.vendedorId ?? Number(user?.id);
    if (!Number.isInteger(vendedorId) || vendedorId < 1)
      throw new BadRequestException("Debe indicarse un vendedor válido");
    const vendedor = await this.users.findOneBy({ id: vendedorId });
    if (!vendedor)
      throw new BadRequestException("El vendedor indicado no existe");

    const lote = await this.lotes.findOneBy({ id: dto.loteId });
    if (!lote) throw new BadRequestException("El lote indicado no existe");
    if (lote.estado === LoteEstado.VENDIDO)
      throw new BadRequestException("El lote ya está vendido");

    // Defensa extra: no vender si ya existe venta activa para el lote.
    const ventaActiva = await this.ventas.findOne({
      where: { loteId: lote.id, estado: VentaEstado.ACTIVA },
    });
    if (ventaActiva)
      throw new BadRequestException("El lote ya tiene una venta activa");

    const plan =
      dto.planPagoId != null
        ? await this.planes.findOneBy({ id: dto.planPagoId })
        : null;
    if (!plan) throw new BadRequestException("Seleccioná un plan de pago válido");

    const fechaVenta = dto.fechaVenta ?? today();
    if (Number.isNaN(new Date(`${fechaVenta}T00:00:00`).getTime()))
      throw new BadRequestException("La fecha de venta es inválida");
    if (fechaVenta < "2000-01-01")
      throw new BadRequestException("La fecha de venta no es válida");

    let reserva: Reserva | null = null;
    if (dto.reservaId != null) {
      reserva = await this.reservas.findOneBy({ id: dto.reservaId });
      if (!reserva)
        throw new BadRequestException("La reserva indicada no existe");
      if (reserva.clienteId !== comprador.id)
        throw new BadRequestException("La reserva pertenece a otro cliente");
      if (reserva.loteId !== lote.id)
        throw new BadRequestException("La reserva pertenece a otro lote");
      if (reserva.estado !== ReservaEstado.ACTIVA)
        throw new BadRequestException(
          "La reserva no está disponible para vender (debe estar activa y vigente)",
        );
      if (reserva.vencimiento && reserva.vencimiento < today())
        throw new BadRequestException(
          "La reserva está vencida; renovala o creá una nueva antes de vender",
        );
      if (reserva.fechaReserva && fechaVenta < reserva.fechaReserva)
        throw new BadRequestException(
          "La fecha de venta no puede ser anterior a la fecha de la reserva",
        );
    }

    const precioLista = money(lote.precio);
    const bonPct = money(plan.bonificaciones);
    const bonImp = money((precioLista * bonPct) / 100);
    const precioFinal = money(precioLista - bonImp);
    const entrega = money(dto.entrega ?? 0);
    if (entrega < 0)
      throw new BadRequestException("La entrega no puede ser negativa");
    if (entrega > precioLista)
      throw new BadRequestException("La entrega no puede superar el precio del lote");
    const sena = reserva ? money(reserva.monto) : 0;
    const anticipo = money(sena + entrega);
    const cantidad = Number(plan.cantidadCuotas || 0);
    const esPlanSinCuotas = cantidad <= 0;
    const financiado = money(Math.max(0, precioFinal - anticipo));
    const interes = money(plan.interes);
    const importeInteres = roundUp2((financiado * interes) / 100);
    const importeTotalAPagar = roundUp2(precioFinal + importeInteres);
    if (esPlanSinCuotas) {
      // Precio de lista - Bonificación + Interés = Entrega + Seña de reserva
      if (Math.abs(importeTotalAPagar - anticipo) >= 0.01)
        throw new BadRequestException(
          "Falta completar el monto total del precio del inmueble. La suma de la entrega y la seña de reserva debe cubrir el importe total a pagar.",
        );
    } else {
      if (anticipo > precioFinal)
        throw new BadRequestException(
          "La suma de seña y entrega no puede superar el precio final del lote",
        );
      const anticipoRequerido = money(plan.anticipo);
      if (anticipoRequerido > 0 && anticipo + 0.001 < anticipoRequerido)
        throw new BadRequestException(
          `La reserva y la entrega deben cubrir el anticipo del plan (US$ ${anticipoRequerido.toFixed(2)}).`,
        );
    }
    const totalFinanciado = roundUp2(financiado + importeInteres);
    const valorCuota =
      cantidad > 0 ? roundUp2(totalFinanciado / cantidad) : 0;

    return this.ds
      .transaction(async (m) => {
        const venta = m.getRepository(Venta).create({
          compradorId: comprador.id,
          loteId: lote.id,
          reservaId: reserva?.id ?? null,
          vendedorId: vendedor.id,
          planPagoId: plan.id,
          pagoMedioId: dto.pagoMedioId ?? null,
          fechaVenta,
          fechaBoleto: dto.fechaBoleto ?? null,
          boletoUrl: dto.boletoUrl ?? null,
          precioLista,
          bonificacionPorcentaje: bonPct,
          bonificacionImporte: bonImp,
          precioFinal,
          anticipo,
          entrega,
          importeFinanciado: financiado,
          cantidadCuotas: cantidad,
          interes,
          formatoPago: dto.formatoPago ?? null,
          garante1: dto.garante1 ?? null,
          garante2: dto.garante2 ?? null,
          garante3: dto.garante3 ?? null,
          estado: dto.estado ?? VentaEstado.ACTIVA,
        });
        const saved = await m.getRepository(Venta).save(venta);
        if (cantidad > 0) {
          const baseVencimiento =
            dto.fechaPrimerVencimiento ?? dto.fechaBoleto ?? fechaVenta;
          for (let i = 1; i <= cantidad; i++) {
            const venc = addMonths(baseVencimiento, i);
            await m.getRepository(Cuota).save(
              m.getRepository(Cuota).create({
                ventaId: saved.id,
                numero: i,
                fechaVencimiento: venc,
                importe: valorCuota,
                saldo: valorCuota,
                estado: CuotaEstado.PENDIENTE,
              }),
            );
          }
        }
        lote.estado = LoteEstado.VENDIDO;
        await m.getRepository(Lote).save(lote);
        if (reserva) {
          reserva.estado = ReservaEstado.CONVERTIDA;
          await m.getRepository(Reserva).save(reserva);
        } else {
          // Compatibilidad: si el lote tenía una reserva activa, se convierte.
          await m
            .getRepository(Reserva)
            .update(
              { loteId: lote.id, estado: ReservaEstado.ACTIVA },
              { estado: ReservaEstado.CONVERTIDA },
            );
        }
        return saved.id;
      })
      .then((ventaId) => this.getById(ventaId, user));
  }

  async update(
    id: number,
    dto: UpdateVentaDto,
    user?: any,
  ): Promise<ResponseDTO<any>> {
    ensureUpdateData(dto);
    const v = await this.ventas.findOne({ where: { id } });
    if (!v) throw new NotFoundException("Venta no encontrada");
    if (user?.role === "CLIENTE" && v.compradorId !== user.id)
      throw new BadRequestException("No podés modificar otra venta");
    const allowed: any = { ...dto };
    delete allowed.fechaPrimerVencimiento;
    delete allowed.compradorId;
    delete allowed.loteId;
    delete allowed.vendedorId;
    Object.assign(v, allowed);
    try {
      await this.ventas.save(v);
      return this.getById(id, user);
    } catch (e: any) {
      if (e?.code === "ER_DUP_ENTRY")
        throw new BadRequestException(
          "Los datos de la venta generan un registro duplicado",
        );
      throw new InternalServerErrorException(
        "Error interno al actualizar la venta",
      );
    }
  }

  async remove(id: number): Promise<ResponseDTO> {
    const v = await this.ventas.findOne({ where: { id } });
    if (!v) throw new NotFoundException("Venta no encontrada");
    if (v.estado === VentaEstado.ACTIVA)
      throw new BadRequestException(
        "No se puede eliminar una venta activa; primero debe cancelarse o finalizarse",
      );
    try {
      await this.ventas.softRemove(v);
      return {
        statusCode: HttpStatus.OK,
        message: "Venta eliminada correctamente",
      };
    } catch {
      throw new InternalServerErrorException(
        "No se puede eliminar la venta porque tiene registros relacionados",
      );
    }
  }
}
