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
import { User } from "../usuario/entities/user.entity.js";
import { CreateReservaDto } from "./dto/create-reserva.dto.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import { PaginationDto } from "../../common/dto/pagination.dto.js";
import { money, today } from "../../common/utils/helpers.js";

@Injectable()
export class ReservaService {
  constructor(
    @InjectRepository(Reserva) private readonly reservas: Repository<Reserva>,
    @InjectRepository(Lote) private readonly lotes: Repository<Lote>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly ds: DataSource,
  ) {}

  async findAll(q: PaginationDto, user?: any): Promise<ResponseDTO<any[]>> {
    const qb = this.reservas
      .createQueryBuilder("r")
      .leftJoinAndSelect("r.cliente", "cliente")
      .leftJoinAndSelect("r.vendedor", "vendedor")
      .leftJoinAndSelect("r.lote", "l")
      .leftJoinAndSelect("l.manzana", "m")
      .leftJoinAndSelect("m.loteo", "lo")
      .orderBy("r.id", "DESC")
      .skip(q.skip)
      .take(q.limit);
    if (user?.role === "CLIENTE")
      qb.andWhere("r.cliente_id = :clienteId", { clienteId: user.id });
    const data = await qb.getMany();
    return {
      statusCode: HttpStatus.OK,
      message: "Reservas obtenidas correctamente",
      data: data.map((r) => this.decorate(r)),
    };
  }

  private decorate(r: Reserva) {
    const monto = Number(r.monto || 0);
    const precioLote = Number(r.precioLote || 0);
    return {
      ...r,
      // Valor de venta restante del lote considerando la seña tomada.
      valorVentaRestante: money(Math.max(0, precioLote - monto)),
    };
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
    const cliente = await this.users.findOneBy({ id: dto.clienteId });
    if (!cliente) throw new BadRequestException("El cliente indicado no existe");

    const vendedorId = dto.vendedorId ?? Number(user?.id);
    if (!Number.isInteger(vendedorId) || vendedorId < 1)
      throw new BadRequestException("Debe indicarse un vendedor válido");
    const vendedor = await this.users.findOneBy({ id: vendedorId });
    if (!vendedor) throw new BadRequestException("El vendedor indicado no existe");

    const lote = await this.lotes.findOneBy({ id: dto.loteId });
    if (!lote) throw new BadRequestException("El lote indicado no existe");
    if (lote.estado === LoteEstado.VENDIDO)
      throw new BadRequestException("El lote ya está vendido");
    if (lote.estado === LoteEstado.RESERVADO)
      throw new BadRequestException("El lote ya tiene una reserva activa");

    const monto = money(dto.monto ?? 0);
    if (monto <= 0)
      throw new BadRequestException("El monto de la reserva debe ser mayor a 0");
    const precioLote = Number(lote.precio || 0);
    if (precioLote > 0 && monto > precioLote)
      throw new BadRequestException(
        "La seña no puede ser mayor que el precio del lote",
      );

    const fechaReserva = dto.fechaReserva ?? today();

    return this.ds
      .transaction(async (m) => {
        const reserva = m.getRepository(Reserva).create({
          loteId: lote.id,
          clienteId: cliente.id,
          vendedorId: vendedor.id,
          monto,
          precioLote,
          fechaReserva,
          vencimiento: dto.vencimiento ?? null,
          observaciones: dto.observaciones ?? null,
          estado: ReservaEstado.ACTIVA,
        });
        const saved = await m.getRepository(Reserva).save(reserva);
        // El lote pasa a "Reservado" y guardamos la seña tomada para
        // reflejar el valor de venta restante (precio - seña).
        lote.estado = LoteEstado.RESERVADO;
        lote.montoReserva = monto;
        await m.getRepository(Lote).save(lote);
        return saved.id;
      })
      .then((reservaId) => this.getById(reservaId, user));
  }

  async cancelar(id: number, user?: any): Promise<ResponseDTO<any>> {
    const r = await this.reservas.findOne({ where: { id } });
    if (!r) throw new NotFoundException("Reserva no encontrada");
    if (r.estado !== ReservaEstado.ACTIVA)
      throw new BadRequestException(
        "Solo se puede cancelar una reserva que esté activa",
      );
    await this.ds.transaction(async (m) => {
      r.estado = ReservaEstado.CANCELADA;
      await m.getRepository(Reserva).save(r);
      const lote = await m.getRepository(Lote).findOneBy({ id: r.loteId });
      if (lote && lote.estado === LoteEstado.RESERVADO) {
        lote.estado = LoteEstado.LIBRE;
        lote.montoReserva = 0;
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
