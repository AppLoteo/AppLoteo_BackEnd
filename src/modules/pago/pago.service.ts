import {
  BadRequestException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";
import { Pago, Moneda } from "./entities/pago.entity.js";
import { PagoCuota } from "../pago-cuota/entities/pago-cuota.entity.js";
import { PagoMedio } from "../pago-medio/entities/pago-medio.entity.js";
import { Venta, VentaEstado } from "../venta/entities/venta.entity.js";
import { Cuota, CuotaEstado } from "../cuota/entities/cuota.entity.js";
import { MedioPago } from "../medio/entities/medio.entity.js";
import { CreatePagoDto } from "./dto/create-pago.dto.js";
import { UpdatePagoDto } from "./dto/update-pago.dto.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import { PaginationDto } from "../../common/dto/pagination.dto.js";
import { money } from "../../common/utils/helpers.js";
import { ensureUpdateData } from "../../common/utils/crud.js";
import { CotizacionService } from "../cotizacion/cotizacion.service.js";
import {
  MEDIOS_PAGO_COLUMNAS,
  medioPagoPorNombre,
} from "../../common/constants/medios-pago.js";

@Injectable()
export class PagoService {
  constructor(
    @InjectRepository(Pago) private readonly pagos: Repository<Pago>,
    @InjectRepository(PagoCuota)
    private readonly pagoCuotas: Repository<PagoCuota>,
    @InjectRepository(PagoMedio)
    private readonly pagoMedios: Repository<PagoMedio>,
    @InjectRepository(Venta) private readonly ventas: Repository<Venta>,
    @InjectRepository(Cuota) private readonly cuotas: Repository<Cuota>,
    @InjectRepository(MedioPago) private readonly medios: Repository<MedioPago>,
    private readonly cotizacionService: CotizacionService,
    private readonly ds: DataSource,
  ) {}

  private normalizeTipoPago(tipo?: string | null) {
    const raw = String(tipo ?? "").trim().toLowerCase();
    if (!raw) return "PAGO_CUOTAS";
    if (raw.includes("libre")) return "PAGO_LIBRE";
    if (raw.includes("cuota")) return "PAGO_CUOTAS";
    throw new BadRequestException("Tipo de pago inválido");
  }

  private async recalcularEstadoVenta(manager: EntityManager, ventaId: number) {
    const venta = await manager.getRepository(Venta).findOneBy({ id: ventaId });
    if (!venta || venta.estado === VentaEstado.CANCELADA) return;
    const cuotas = await manager.getRepository(Cuota).find({ where: { ventaId } });
    const pendiente = cuotas.some((c) => Number(c.saldo) > 0.0001);
    const nuevo = pendiente ? VentaEstado.ACTIVA : VentaEstado.FINALIZADA;
    if (venta.estado !== nuevo) {
      venta.estado = nuevo;
      await manager.getRepository(Venta).save(venta);
    }
  }

  async findAll(q: PaginationDto, user?: any): Promise<ResponseDTO<any[]>> {
    const skip = Number(q?.skip) || 0;
    const limit = Number(q?.limit) || 10;

    const qb = this.pagos
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.venta", "v")
      .leftJoinAndSelect("v.comprador", "comprador")
      .leftJoinAndSelect("v.vendedor", "vendedor")
      .leftJoinAndSelect("p.mediosPago", "mediosPago")
      .leftJoinAndSelect("mediosPago.medioPago", "medioPago")
      .orderBy("p.fechaPago", "DESC")
      .addOrderBy("p.id", "DESC")
      .skip(skip)
      .take(limit);
    if (user?.role === "CLIENTE")
      qb.andWhere("v.comprador_id = :compradorId", { compradorId: user.id });
    const data = await qb.getMany();
    return {
      statusCode: HttpStatus.OK,
      message: "Pagos obtenidos correctamente",
      data,
    };
  }
  async getById(id: number, user?: any): Promise<ResponseDTO<any>> {
    const p = await this.pagos.findOne({
      where: { id },
      relations: ["venta", "venta.comprador", "venta.vendedor"],
    });
    if (!p) throw new NotFoundException("Pago no encontrado");
    if (user?.role === "CLIENTE" && p.venta.compradorId !== user.id)
      throw new UnauthorizedException("No podés consultar otro pago");
    const [cuotas, medios] = await Promise.all([
      this.pagoCuotas.find({
        where: { pagoId: id },
        relations: ["cuota"],
        order: { id: "ASC" },
      }),
      this.pagoMedios.find({
        where: { pagoId: id },
        relations: ["medioPago"],
        order: { id: "ASC" },
      }),
    ]);
    return {
      statusCode: HttpStatus.OK,
      message: "Pago obtenido correctamente",
      data: { ...p, cuotas, medios, mediosPago: medios },
    };
  }

  async create(dto: CreatePagoDto, user: any): Promise<ResponseDTO<any>> {
    const venta = await this.ventas.findOne({ where: { id: dto.ventaId } });
    if (!venta) throw new BadRequestException("La venta indicada no existe");
    if (user?.role === "CLIENTE" && venta.compradorId !== user.id)
      throw new UnauthorizedException(
        "No podés registrar un pago para otra venta",
      );
    const total = money(dto.importeTotal);
    if (total <= 0)
      throw new BadRequestException("El importe total debe ser mayor a cero");
    const moneda = Moneda.USD;
    const tipoPago = this.normalizeTipoPago(dto.tipoPago);
    const selectedIds = Array.from(new Set(dto.cuotaIds ?? []));
    if (tipoPago === "PAGO_CUOTAS" && selectedIds.length === 0)
      throw new BadRequestException("Seleccioná al menos una cuota para cobrar");
    const medios = dto.mediosPago ?? [];
    if (medios.length === 0)
      throw new BadRequestException("Seleccioná al menos un medio de pago");
    const sumaMedios = money(medios.reduce((a, x) => a + money(x.importe), 0));
    if (Math.abs(sumaMedios - total) > 0.01)
      throw new BadRequestException("La suma de los medios de pago debe coincidir con el importe total");
    if (medios.some((x) => money(x.importe) <= 0))
      throw new BadRequestException("Cada medio de pago debe tener un importe mayor a cero");
    const cotizacionDolar =
      dto.cotizacionDolar != null && Number(dto.cotizacionDolar) > 0
        ? Number(dto.cotizacionDolar)
        : await this.cotizacionService.dolarValor();

    const importesMedios: Record<string, number> = {};
    for (const m of MEDIOS_PAGO_COLUMNAS) importesMedios[m.propiedad] = 0;

    return this.ds
      .transaction(async (m) => {
        const medioIds = Array.from(new Set(medios.map((x) => x.medioPagoId)));
        if (medioIds.length !== medios.length)
          throw new BadRequestException("No repitas el mismo medio de pago");
        for (const item of medios) {
          const medio = await m.getRepository(MedioPago).findOneBy({ id: item.medioPagoId });
          if (!medio) throw new BadRequestException(`El medio de pago ${item.medioPagoId} no existe`);
          const catalogo = medioPagoPorNombre(medio.nombre);
          if (catalogo) {
            importesMedios[catalogo.propiedad] = money(
              Number(importesMedios[catalogo.propiedad]) + money(item.importe),
            );
          }
        }

        const pago = await m.getRepository(Pago).save(
          m.getRepository(Pago).create({
            ventaId: venta.id,
            usuarioId: user?.id ?? null,
            fechaPago: dto.fechaPago,
            importeTotal: total,
            moneda,
            cotizacionDolar,
            ...importesMedios,
            observaciones: dto.observaciones ?? null,
            comprobanteUrl: dto.comprobanteUrl ?? null,
          }),
        );
        const cuotaRepo = m.getRepository(Cuota);
        const all = await cuotaRepo.find({
          where: { ventaId: venta.id },
          order: { numero: "ASC" },
        });
        const targets =
          tipoPago === "PAGO_CUOTAS"
            ? all.filter((c) => selectedIds.includes(c.id))
            : all.filter((c) => Number(c.saldo) > 0);
        if (tipoPago === "PAGO_CUOTAS") {
          if (targets.length !== selectedIds.length)
            throw new BadRequestException("Una o más cuotas seleccionadas no pertenecen a la venta");
          for (const target of targets) {
            if (Number(target.saldo) <= 0)
              throw new BadRequestException("No se puede cobrar una cuota ya pagada");
            const anterioresPendientes = all.filter(
              (c) => Number(c.numero) < Number(target.numero) && Number(c.saldo) > 0,
            );
            const pendientesSeleccionadas = anterioresPendientes.every((c) => selectedIds.includes(c.id));
            if (!pendientesSeleccionadas)
              throw new BadRequestException("Debés seleccionar las cuotas pendientes en orden secuencial");
          }
        }

        let restante = total;
        for (const c of targets) {
          if (restante <= 0) break;
          if (Number(c.saldo) <= 0) continue;
          const applied = money(Math.min(Number(c.saldo), restante));
          c.saldo = money(Number(c.saldo) - applied);
          c.estado = c.saldo <= 0 ? CuotaEstado.PAGADA : CuotaEstado.PARCIAL;
          if (c.estado !== CuotaEstado.PAGADA && new Date(`${c.fechaVencimiento}T23:59:59`) < new Date())
            c.estado = CuotaEstado.VENCIDA;
          await cuotaRepo.save(c);
          await m.getRepository(PagoCuota).save(
            m.getRepository(PagoCuota).create({
              pagoId: pago.id,
              cuotaId: c.id,
              importeAplicado: applied,
            }),
          );
          restante = money(restante - applied);
        }
        if (tipoPago === "PAGO_CUOTAS" && restante > 0)
          throw new BadRequestException("El importe supera el saldo disponible de las cuotas seleccionadas");
        if (tipoPago === "PAGO_LIBRE" && restante > 0)
          throw new BadRequestException("El importe supera el saldo pendiente de la venta");

        for (const item of medios) {
          await m.getRepository(PagoMedio).save(
            m.getRepository(PagoMedio).create({
              pagoId: pago.id,
              medioPagoId: item.medioPagoId,
              importe: money(item.importe),
              referencia: item.referencia ?? null,
            }),
          );
        }

        await this.recalcularEstadoVenta(m, venta.id);
        return pago.id;
      })
      .then((pagoId) => this.getById(pagoId, user));
  }

  async update(
    id: number,
    dto: UpdatePagoDto,
    user: any,
  ): Promise<ResponseDTO<any>> {
    ensureUpdateData(dto);
    const p = await this.pagos.findOne({ where: { id }, relations: ["venta"] });
    if (!p) throw new NotFoundException("Pago no encontrado");
    if (user?.role === "CLIENTE" && p.venta.compradorId !== user.id)
      throw new UnauthorizedException("No podés modificar otro pago");
    const allowed: any = {};
    for (const k of [
      "fechaPago",
      "importeTotal",
      "cotizacionDolar",
      "observaciones",
      "comprobanteUrl",
    ])
      if ((dto as any)[k] !== undefined) allowed[k] = (dto as any)[k];
    Object.assign(p, allowed);
    try {
      await this.pagos.save(p);
      return this.getById(id, user);
    } catch {
      throw new InternalServerErrorException(
        "Error interno al actualizar el pago",
      );
    }
  }
  async remove(id: number): Promise<ResponseDTO> {
    try {
      await this.ds.transaction(async (manager) => {
        const pagoRepo = manager.getRepository(Pago);
        const pago = await pagoRepo.findOneBy({ id });
        if (!pago) throw new NotFoundException("Pago no encontrado");

        const allocationRepo = manager.getRepository(PagoCuota);
        const quotaRepo = manager.getRepository(Cuota);
        const allocations = await allocationRepo.find({
          where: { pagoId: id },
        });
        const now = new Date();

        for (const allocation of allocations) {
          const cuota = await quotaRepo.findOne({
            where: { id: allocation.cuotaId },
            lock: { mode: "pessimistic_write" },
          });
          if (!cuota)
            throw new BadRequestException(
              `No se encontró la cuota ${allocation.cuotaId} para revertir el pago`,
            );

          cuota.saldo = money(
            Math.min(
              Number(cuota.importe),
              Number(cuota.saldo) + Number(allocation.importeAplicado),
            ),
          );
          const vencida = new Date(`${cuota.fechaVencimiento}T23:59:59`) < now;
          if (cuota.saldo >= Number(cuota.importe))
            cuota.estado = vencida
              ? CuotaEstado.VENCIDA
              : CuotaEstado.PENDIENTE;
          else
            cuota.estado = vencida ? CuotaEstado.VENCIDA : CuotaEstado.PARCIAL;
          await quotaRepo.save(cuota);
        }

        await pagoRepo.softDelete({ id });
        await this.recalcularEstadoVenta(manager, pago.ventaId);
      });
      return {
        statusCode: HttpStatus.OK,
        message: "Pago eliminado correctamente",
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      throw new InternalServerErrorException("No se puede eliminar el pago");
    }
  }
}
