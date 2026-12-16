import {
  BadRequestException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { Lote, LoteEstado } from "./entities/lote.entity.js";
import { Manzana } from "../manzana/entities/manzana.entity.js";
import { Servicio } from "../servicio/entities/servicio.entity.js";
import { Venta, VentaEstado } from "../venta/entities/venta.entity.js";
import { Reserva, ReservaEstado } from "../reserva/entities/reserva.entity.js";
import { LoteServicio } from "../lote-servicio/entities/lote-servicio.entity.js";
import { CreateLoteDto } from "./dto/create-lote.dto.js";
import { UpdateLoteDto } from "./dto/update-lote.dto.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import { PaginationDto } from "../../common/dto/pagination.dto.js";
import { money, today } from "../../common/utils/helpers.js";
import { ensureUpdateData } from "../../common/utils/crud.js";

@Injectable()
export class LoteService {
  constructor(
    @InjectRepository(Lote) private readonly lotes: Repository<Lote>,
    @InjectRepository(Manzana) private readonly manzanas: Repository<Manzana>,
    @InjectRepository(Servicio)
    private readonly servicios: Repository<Servicio>,
    @InjectRepository(LoteServicio)
    private readonly loteServicios: Repository<LoteServicio>,
    @InjectRepository(Venta) private readonly ventas: Repository<Venta>,
    @InjectRepository(Reserva) private readonly reservas: Repository<Reserva>,
    private readonly dataSource: DataSource,
  ) {}

  private async decorate(lot: Lote) {
    const sale = await this.ventas.findOne({
      where: { loteId: lot.id, estado: VentaEstado.ACTIVA },
      relations: ["comprador"],
    });
    const servicios = (lot.servicios ?? [])
      .map((item) => item.servicio)
      .filter(Boolean);
    const precio = Number(lot.precio || 0);
    return {
      ...lot,
      servicios,
      precioVenta: money(Math.max(0, precio)),
      displayStatus: this.statusLabel(lot.estado),
      comprador: sale && sale.comprador
        ? `${sale.comprador.nombre} ${sale.comprador.apellido}`
        : null,
      compradorDni: sale?.comprador?.dni ?? null,
      compradorTelefono1: (sale?.comprador as any)?.telefono ?? null,
      compradorTelefono2: (sale?.comprador as any)?.telefono2 ?? null,
    };
  }

  async findAll(
    q: PaginationDto & {
      manzanaId?: number;
      loteoId?: number;
      estado?: LoteEstado;
    },
  ): Promise<ResponseDTO<any[]>> {
    const qb = this.lotes
      .createQueryBuilder("l")
      .leftJoinAndSelect("l.manzana", "m")
      .leftJoinAndSelect("m.loteo", "lo")
      .leftJoinAndSelect("l.servicios", "ls")
      .leftJoinAndSelect("ls.servicio", "s")
      .orderBy("lo.nombre", "ASC")
      .addOrderBy("m.nombre", "ASC")
      .skip(q.skip)
      .take(q.limit);

    if (q.manzanaId)
      qb.andWhere("l.manzana_id = :manzanaId", { manzanaId: q.manzanaId });
    if (q.loteoId) qb.andWhere("m.loteo_id = :loteoId", { loteoId: q.loteoId });
    if (q.estado) qb.andWhere("l.estado = :estado", { estado: q.estado });

    const data = await qb.getMany();
    const result = await Promise.all(data.map((lot) => this.decorate(lot)));

    return {
      statusCode: HttpStatus.OK,
      message: "Lotes obtenidos correctamente",
      data: result,
    };
  }

  statusLabel(status: LoteEstado) {
    return (
      (
        {
          DISPONIBLE: "Disponible",
          RESERVADO: "Reservado",
          VENDIDO: "Vendido",
        } as Record<string, string>
      )[status] ?? "Disponible"
    );
  }

  async getById(id: number): Promise<ResponseDTO<any>> {
    const data = await this.lotes.findOne({
      where: { id },
      relations: [
        "manzana",
        "manzana.loteo",
        "servicios",
        "servicios.servicio",
      ],
    });
    if (!data) throw new NotFoundException("Lote no encontrado");
    return {
      statusCode: HttpStatus.OK,
      message: "Lote obtenido correctamente",
      data: await this.decorate(data),
    };
  }

  async create(dto: CreateLoteDto): Promise<ResponseDTO<any>> {
    const manzana = await this.manzanas.findOneBy({ id: dto.manzanaId });
    if (!manzana)
      throw new BadRequestException("La manzana indicada no existe");

    const rawServiciosIds = dto.serviciosIds ?? [];
    const servicioIds = [
      ...new Set(
        rawServiciosIds
          .map((id) => Number(id))
          .filter((id) => !isNaN(id) && id > 0),
      ),
    ];

    let servicios: Servicio[] = [];
    if (servicioIds.length > 0) {
      servicios = await this.servicios.findBy({ id: In(servicioIds) });

      if (servicios.length !== servicioIds.length) {
        const encontradosIds = servicios.map((s) => s.id);
        const faltantes = servicioIds.filter(
          (id) => !encontradosIds.includes(id),
        );

        throw new BadRequestException(
          `Los siguientes IDs de servicios no existen en la base de datos: [${faltantes.join(", ")}]. Recibidos: [${servicioIds.join(", ")}]`,
        );
      }
    }

    try {
      const id = await this.dataSource.transaction(async (manager) => {
        const loteRepo = manager.getRepository(Lote);

        // Si existe un lote con el mismo nombre en la misma manzana pero
        // fue eliminado (soft-delete), lo recuperamos y lo pisamos con los
        // datos nuevos. Asi se puede volver a crear un lote con un nombre
        // que antes se habia borrado, sin chocar con el indice unico.
        const eliminado = await loteRepo.findOne({
          where: { manzanaId: dto.manzanaId, nombre: dto.nombre },
          withDeleted: true,
        });

        let lote: Lote;
        if (eliminado && eliminado.deletedAt) {
          lote = eliminado;
          lote.deletedAt = undefined;
          lote.largo = money(dto.largo);
          lote.ancho = money(dto.ancho);
          lote.superficie = money(dto.largo) * money(dto.ancho);
          lote.precio = money(dto.precio);
          lote.estado = LoteEstado.DISPONIBLE; // Estado solo por flujo comercial
          lote.calle_1 = dto.calle_1 ?? null;
          lote.calle_2 = dto.calle_2 ?? null;
          lote.calle_3 = dto.calle_3 ?? null;
          lote.parcela = dto.parcela ?? null;
          // Limpiamos los servicios viejos del lote recuperado.
          await manager.getRepository(LoteServicio).delete({ loteId: lote.id });
        } else {
          lote = loteRepo.create({
            manzanaId: dto.manzanaId,
            nombre: dto.nombre,
            largo: money(dto.largo),
            ancho: money(dto.ancho),
            superficie: money(dto.largo) * money(dto.ancho),
            precio: money(dto.precio),
            estado: LoteEstado.DISPONIBLE, // Todo lote nace disponible
            calle_1: dto.calle_1 ?? null,
            calle_2: dto.calle_2 ?? null,
            calle_3: dto.calle_3 ?? null,
            parcela: dto.parcela ?? null,
          });
        }
        const saved = await loteRepo.save(lote);
        /*(await manager.getRepository(Lote).save(lote)) as Lote;*/

        if (servicios.length > 0) {
          const loteServiciosToSave = servicios.map((s) =>
            manager.getRepository(LoteServicio).create({
              loteId: saved.id,
              servicioId: s.id,
            }),
          );
          await manager.getRepository(LoteServicio).save(loteServiciosToSave);
        }
        return saved.id;
      });

      // 💡 Se obtiene la data del lote recién creado y se sobreescribe el status y mensaje
      const createdLoteResponse = await this.getById(id);

      return {
        statusCode: HttpStatus.CREATED,
        message: "Lote creado correctamente",
        data: createdLoteResponse.data,
      };
    } catch (error: any) {
      if (error?.code === "ER_DUP_ENTRY")
        throw new BadRequestException(
          "Ya existe un lote con ese código dentro de la manzana",
        );
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException("Error interno al crear el lote");
    }
  }

  /*
  async create(dto: CreateLoteDto): Promise<ResponseDTO<any>> {
    const manzana = await this.manzanas.findOneBy({ id: dto.manzanaId });
    if (!manzana)
      throw new BadRequestException("La manzana indicada no existe");

    const rawServiciosIds = dto.serviciosIds ?? [];
    const servicioIds = [
      ...new Set(
        rawServiciosIds
          .map((id) => Number(id))
          .filter((id) => !isNaN(id) && id > 0),
      ),
    ];

    let servicios: Servicio[] = [];
    if (servicioIds.length > 0) {
      servicios = await this.servicios.findBy({ id: In(servicioIds) });

      if (servicios.length !== servicioIds.length) {
        const encontradosIds = servicios.map((s) => s.id);
        const faltantes = servicioIds.filter(
          (id) => !encontradosIds.includes(id),
        );

        throw new BadRequestException(
          `Los siguientes IDs de servicios no existen en la base de datos: [${faltantes.join(", ")}]. Recibidos: [${servicioIds.join(", ")}]`,
        );
      }
    }

    try {
      const id = await this.dataSource.transaction(async (manager) => {
        const lote = manager.getRepository(Lote).create({
          manzanaId: dto.manzanaId,
          codigo: dto.codigo,
          largo: money(dto.largo),
          ancho: money(dto.ancho),
          superficie: money(dto.largo) * money(dto.ancho),
          precio: money(dto.precio),
          estado: dto.estado ?? LoteEstado.DISPONIBLE,
          direccion: dto.direccion ?? null,
          entreCalle1: dto.entreCalle1 ?? null,
          entreCalle2: dto.entreCalle2 ?? null,
        });
        const saved = await manager.getRepository(Lote).save(lote);

        if (servicios.length > 0) {
          const loteServiciosToSave = servicios.map((s) =>
            manager.getRepository(LoteServicio).create({
              loteId: saved.id,
              servicioId: s.id,
            }),
          );
          await manager.getRepository(LoteServicio).save(loteServiciosToSave);
        }
        return saved.id;
      });

      return this.getById(id);
    } catch (error: any) {
      if (error?.code === "ER_DUP_ENTRY")
        throw new BadRequestException(
          "Ya existe un lote con ese código dentro de la manzana",
        );
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException("Error interno al crear el lote");
    }
  }*/

  async update(id: number, dto: UpdateLoteDto): Promise<ResponseDTO<any>> {
    ensureUpdateData(dto);
    const lote = await this.lotes.findOne({
      where: { id },
      relations: ["servicios"],
    });
    if (!lote) throw new NotFoundException("Lote no encontrado");

    if (dto.manzanaId !== undefined) {
      if (!(await this.manzanas.existsBy({ id: dto.manzanaId })))
        throw new BadRequestException("La manzana indicada no existe");
      lote.manzanaId = dto.manzanaId;
    }

    if (dto.nombre !== undefined) lote.nombre = dto.nombre;
    if (dto.largo !== undefined) lote.largo = money(dto.largo);
    if (dto.ancho !== undefined) lote.ancho = money(dto.ancho);
    lote.superficie = money(lote.largo) * money(lote.ancho);
    if (dto.precio !== undefined) lote.precio = money(dto.precio);
    // El estado no se edita manualmente: lo controla Reserva/Venta/Cancelación.
    if (dto.calle_1 !== undefined) lote.calle_1 = dto.calle_1 ?? null;
    if (dto.calle_2 !== undefined) lote.calle_2 = dto.calle_2 ?? null;
    if (dto.calle_3 !== undefined) lote.calle_3 = dto.calle_3 ?? null;
    if (dto.parcela !== undefined) lote.parcela = dto.parcela ?? null;
    
    let servicioIds: number[] | undefined = undefined;
    let servicios: Servicio[] = [];

    if (dto.serviciosIds !== undefined) {
      const rawServiciosIds = dto.serviciosIds ?? [];
      servicioIds = [
        ...new Set(
          rawServiciosIds
            .map((s) => Number(s))
            .filter((s) => !isNaN(s) && s > 0),
        ),
      ];

      if (servicioIds.length > 0) {
        servicios = await this.servicios.findBy({ id: In(servicioIds) });
        if (servicios.length !== servicioIds.length) {
          const encontradosIds = servicios.map((s) => s.id);
          const faltantes = servicioIds.filter(
            (id) => !encontradosIds.includes(id),
          );

          throw new BadRequestException(
            `Los siguientes IDs de servicios no existen en la BD: [${faltantes.join(", ")}]. IDs recibidos del front: [${servicioIds.join(", ")}]`,
          );
        }
      }
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(Lote).save(lote);

        if (servicioIds !== undefined) {
          await manager.getRepository(LoteServicio).delete({ loteId: id });

          if (servicios.length > 0) {
            const loteServiciosToSave = servicios.map((servicio) =>
              manager.getRepository(LoteServicio).create({
                loteId: id,
                servicioId: servicio.id,
              }),
            );
            await manager.getRepository(LoteServicio).save(loteServiciosToSave);
          }
        }
      });

      return this.getById(id);
    } catch (error: any) {
      if (error?.code === "ER_DUP_ENTRY")
        throw new BadRequestException(
          "Ya existe un lote con ese nombre dentro de la manzana",
        );
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException(
        "Error interno al actualizar el lote",
      );
    }
  }
  async remove(id: number): Promise<ResponseDTO> {
    const lote = await this.lotes.findOneBy({ id });
    if (!lote) throw new NotFoundException("Lote no encontrado");
    const sale = await this.ventas.findOneBy({
      loteId: id,
      estado: VentaEstado.ACTIVA,
    });
    if (sale)
      throw new BadRequestException(
        "No se puede eliminar un lote con una venta activa",
      );

    const reservaActiva = await this.reservas.findOne({
      where: [
        { loteId: id, estado: ReservaEstado.ACTIVA },
        { loteId: id, estado: ReservaEstado.VENCIDA },
      ],
    });
    if (reservaActiva)
      throw new BadRequestException(
        "No se puede eliminar un lote con una reserva activa o vigente",
      );

    try {
      await this.lotes.softRemove(lote);
      return {
        statusCode: HttpStatus.OK,
        message: "Lote eliminado correctamente",
      };
    } catch {
      throw new InternalServerErrorException(
        "No se puede eliminar el lote porque tiene registros relacionados",
      );
    }
  }
}
