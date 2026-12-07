import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Lote } from "../../lote/entities/lote.entity.js";
import { PlanPago } from "../../plan/entities/plan.entity.js";
import { User } from "../../usuario/entities/user.entity.js";
import { MedioPago } from "../../medio/entities/medio.entity.js";

export enum VentaEstado {
  ACTIVA = "ACTIVA",
  CANCELADA = "CANCELADA",
  FINALIZADA = "FINALIZADA",
}

@Entity("ventas")
export class Venta {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "comprador_id", type: "int" }) compradorId!: number;
  @ManyToOne(() => User, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "comprador_id" })
  comprador!: User;

  @Column({ name: "lote_id", type: "int" }) loteId!: number;
  @ManyToOne(() => Lote, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "lote_id" })
  lote!: Lote;

  // Reserva de origen (opcional). Solo se guarda el id; la FK vive en la base.
  @Column({ name: "reserva_id", type: "int", nullable: true })
  reservaId!: number | null;

  @Column({ name: "vendedor_id", type: "int" }) vendedorId!: number;
  @ManyToOne(() => User, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "vendedor_id" })
  vendedor!: User;

  @Column({ name: "plan_pago_id", type: "int", nullable: true }) planPagoId!:
    | number
    | null;
  @ManyToOne(() => PlanPago, {
    eager: true,
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "plan_pago_id" })
  planPago!: PlanPago | null;

  // Medio de pago acordado para la venta (opcional). Se usa en Cobranzas
  // para preseleccionar el medio al registrar un cobro.
  @Column({ name: "pago_medio_id", type: "int", nullable: true })
  pagoMedioId!: number | null;
  @ManyToOne(() => MedioPago, {
    eager: true,
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "pago_medio_id" })
  pagoMedio!: MedioPago | null;

  @Column({ name: "fecha_venta", type: "date" }) fechaVenta!: string;
  @Column({ name: "fecha_boleto", type: "date", nullable: true }) fechaBoleto!:
    | string
    | null;
  @Column({ name: "boleto_url", type: "varchar", length: 500, nullable: true })
  boletoUrl!: string | null;
  @Column({ name: "reserva", type: "boolean", default: false }) reserva!: boolean;
  @Column({ name: "fecha_reserva", type: "date", nullable: true }) fechaReserva!:
    | string
    | null;
  @Column({ name: "precio_lista", type: "decimal", precision: 16, scale: 2 })
  precioLista!: number;
  @Column({
    name: "bonificacion_porcentaje",
    type: "decimal",
    precision: 8,
    scale: 2,
    default: 0,
  })
  bonificacionPorcentaje!: number;
  @Column({
    name: "bonificacion_importe",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  bonificacionImporte!: number;
  @Column({ name: "precio_final", type: "decimal", precision: 16, scale: 2 })
  precioFinal!: number;
  @Column({
    name: "anticipo",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  anticipo!: number;
  @Column({
    name: "entrega",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  entrega!: number;
  @Column({
    name: "importe_financiado",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  importeFinanciado!: number;
  @Column({ name: "cantidad_cuotas", type: "int", default: 0 })
  cantidadCuotas!: number;
  @Column({
    name: "interes",
    type: "decimal",
    precision: 8,
    scale: 2,
    default: 0,
  })
  interes!: number;
  @Column({ name: "formato_pago", type: "text", nullable: true }) formatoPago!:
    | string
    | null;
  @Column({ name: "garante1", type: "json", nullable: true })
  garante1!: Record<string, unknown> | null;
  @Column({ name: "garante2", type: "json", nullable: true })
  garante2!: Record<string, unknown> | null;
  @Column({ name: "garante3", type: "json", nullable: true })
  garante3!: Record<string, unknown> | null;
  @Column({ type: "enum", enum: VentaEstado, default: VentaEstado.ACTIVA })
  estado!: VentaEstado;
  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 6 })
  createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "datetime", precision: 6 })
  updatedAt!: Date;
  @DeleteDateColumn({ name: "deleted_at", type: "datetime", precision: 6 })
  deletedAt?: Date;
}
