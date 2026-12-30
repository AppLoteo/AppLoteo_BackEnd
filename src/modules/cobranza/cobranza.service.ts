import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Venta, VentaEstado } from "../venta/entities/venta.entity.js";
import { Cuota, CuotaEstado } from "../cuota/entities/cuota.entity.js";
import { Pago } from "../pago/entities/pago.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";

@Injectable()
export class CobranzaService {
  constructor(
    @InjectRepository(Venta) private readonly ventas: Repository<Venta>,
    @InjectRepository(Cuota) private readonly cuotas: Repository<Cuota>,
    @InjectRepository(Pago) private readonly pagos: Repository<Pago>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}
  async deudores(user?: any): Promise<ResponseDTO<any[]>> {
    const ventas = await this.ventas.find({
      where: { estado: VentaEstado.ACTIVA },
      relations: ["comprador", "lote", "planPago"],
    });
    const out: any[] = [];
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const puedeVerDeudaTotal = user?.role === "ADMIN";
    for (const v of ventas) {
      const cuotas = await this.cuotas.find({
        where: { ventaId: v.id },
        order: { numero: "ASC" },
      });
      const venc = cuotas.filter(
        (c) =>
          Number(c.saldo) > 0 &&
          String(c.fechaVencimiento).slice(0, 10) < todayStr,
      );
      const adeudado = cuotas.reduce((a, c) => a + Number(c.saldo), 0);
      const saldoMoroso = venc.reduce((a, c) => a + Number(c.saldo), 0);
      const cuotasVencidas = venc.length;
      const estado =
        cuotasVencidas > 5
          ? "Moroso"
          : cuotasVencidas >= 3
            ? "C. Impagas"
            : "Al día";
      if (venc.length || adeudado > 0) {
        const item: any = {
          ventaId: v.id,
          compradorId: v.compradorId,
          comprador: v.comprador ? `${v.comprador.nombre} ${v.comprador.apellido}` : 'Sin comprador',
          dni: v.comprador?.dni ?? '',
          lote: v.lote.nombre,
          plan: v.planPago?.nombre ?? v.formatoPago,
          cantidadCuotas: cuotas.length,
          cuotasPagadas: cuotas.filter((c) => c.estado === CuotaEstado.PAGADA)
            .length,
          cuotasPendientes: cuotas.filter((c) => Number(c.saldo) > 0).length,
          cuotasVencidas,
          cuotasMorosas: cuotasVencidas,
          ultimoVencimiento: venc[0]?.fechaVencimiento ?? null,
          saldoDeudor: adeudado,
          saldoMoroso,
          estado,
        };
        if (puedeVerDeudaTotal) {
          item.totalVencido = saldoMoroso;
          item.totalAdeudado = adeudado;
        }
        out.push(item);
      }
    }
    return {
      statusCode: 200,
      message: "Deudores obtenidos correctamente",
      data: out,
    };
  }
  async cuentaComprador(id: number, user?: any): Promise<ResponseDTO<any>> {
    if (user?.role === "CLIENTE" && user.id !== id)
      throw new UnauthorizedException("No podés consultar otra cuenta");
    const comprador = await this.users.findOneBy({ id });
    if (!comprador) throw new NotFoundException("Comprador no encontrado");
    const ventas = await this.ventas.find({
      where: { compradorId: id, estado: VentaEstado.ACTIVA },
      relations: ["lote", "lote.manzana", "lote.manzana.loteo", "planPago"],
    });
    const data = await Promise.all(
      ventas.map(async (v) => ({
        venta: v,
        cuotas: await this.cuotas.find({
          where: { ventaId: v.id },
          order: { numero: "ASC" },
        }),
        pagos: await this.pagos.find({
          where: { ventaId: v.id },
          relations: ["mediosPago", "mediosPago.medioPago"],
          order: { fechaPago: "ASC", id: "ASC" },
        }),
      })),
    );
    return {
      statusCode: 200,
      message: "Cuenta corriente obtenida correctamente",
      data: { comprador, ventas: data },
    };
  }
}
