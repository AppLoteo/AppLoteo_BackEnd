import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Lote, LoteEstado } from "../lote/entities/lote.entity.js";
import { Pago } from "../pago/entities/pago.entity.js";
import { CobranzaService } from "../cobranza/cobranza.service.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";
import { money } from "../../common/utils/helpers.js";
import {
  MEDIOS_PAGO_COLUMNAS,
  MedioPagoColumna,
} from "../../common/constants/medios-pago.js";

@Injectable()
export class ReporteService {
  constructor(
    @InjectRepository(Lote) private readonly lotes: Repository<Lote>,
    @InjectRepository(Pago) private readonly pagos: Repository<Pago>,
    private readonly cobranza: CobranzaService,
  ) {}
  async reporteVentas(): Promise<ResponseDTO<any>> {
    const lots = await this.lotes.find({
      relations: ["manzana", "manzana.loteo"],
    });
    const data = {
      totales: {
        disponibles: lots.filter((x) => x.estado === LoteEstado.DISPONIBLE)
          .length,
        reservados: lots.filter((x) => x.estado === LoteEstado.RESERVADO)
          .length,
        vendidos: lots.filter((x) => x.estado === LoteEstado.VENDIDO).length,
        total: lots.length,
      },
      porManzana: Object.values(
        lots.reduce((a: any, l) => {
          const k = l.manzana?.nombre ?? "?";
          a[k] ??= {
            manzana: k,
            disponibles: 0,
            reservados: 0,
            vendidos: 0,
          };
          a[k][
            l.estado === LoteEstado.DISPONIBLE
              ? "disponibles"
              : l.estado === LoteEstado.RESERVADO
                ? "reservados"
                : "vendidos"
          ]++;
          return a;
        }, {}),
      ),
    };
    return {
      statusCode: 200,
      message: "Reporte de ventas obtenido correctamente",
      data,
    };
  }
  async deudores() {
    return this.cobranza.deudores();
  }

  async cobranzasPorFecha(
    desde?: string,
    hasta?: string,
  ): Promise<ResponseDTO<any>> {
    const fechaValida = (v?: string) =>
      !v || /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (!fechaValida(desde) || !fechaValida(hasta))
      throw new BadRequestException("Las fechas deben tener formato AAAA-MM-DD");

    const qb = this.pagos.createQueryBuilder("p");
    if (desde) qb.andWhere("p.fechaPago >= :desde", { desde });
    if (hasta) qb.andWhere("p.fechaPago <= :hasta", { hasta });
    const pagos = await qb
      .orderBy("p.fechaPago", "ASC")
      .addOrderBy("p.id", "ASC")
      .getMany();

    const mediosVacios = (): Record<MedioPagoColumna, number> => {
      const out: any = {};
      for (const m of MEDIOS_PAGO_COLUMNAS) out[m.columna] = 0;
      return out;
    };

    const porFecha = new Map<string, any>();
    const totalesMedios = mediosVacios();
    let totalGeneral = 0;

    for (const p of pagos) {
      const fecha = String(p.fechaPago).slice(0, 10);
      const fila =
        porFecha.get(fecha) ??
        ({ fecha, cantidadPagos: 0, total: 0, medios: mediosVacios() } as any);
      fila.cantidadPagos++;
      fila.total = money(fila.total + Number(p.importeTotal || 0));
      totalGeneral = money(totalGeneral + Number(p.importeTotal || 0));
      for (const m of MEDIOS_PAGO_COLUMNAS) {
        const valor = Number((p as any)[m.propiedad] || 0);
        fila.medios[m.columna] = money(fila.medios[m.columna] + valor);
        totalesMedios[m.columna] = money(totalesMedios[m.columna] + valor);
      }
      porFecha.set(fecha, fila);
    }

    return {
      statusCode: 200,
      message: "Reporte de cobranzas por fecha obtenido correctamente",
      data: {
        desde: desde ?? null,
        hasta: hasta ?? null,
        medios: MEDIOS_PAGO_COLUMNAS.map((m) => ({
          nombre: m.nombre,
          columna: m.columna,
        })),
        porFecha: Array.from(porFecha.values()),
        totales: { total: totalGeneral, medios: totalesMedios },
      },
    };
  }
}
