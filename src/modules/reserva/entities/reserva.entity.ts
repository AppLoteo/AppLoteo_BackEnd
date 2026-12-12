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

// Estado en el que puede estar una reserva.
export enum ReservaEstado {
  ACTIVA = "ACTIVA",
  VENCIDA = "VENCIDA",
  CONVERTIDA = "CONVERTIDA",
  CANCELADA = "CANCELADA",
}

@Entity("reservas")
export class Reserva {
  @PrimaryGeneratedColumn()
  id!: number;

  // Lote reservado
  @Column({ name: "lote_id", type: "int" })
  loteId!: number;
  @ManyToOne(() => Lote, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "lote_id" })
  lote!: Lote;

  // Cliente que reserva
  @Column({ name: "cliente_id", type: "int" })
  clienteId!: number;
  @ManyToOne(() => User, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "cliente_id" })
  cliente!: User;

  // Vendedor que toma la reserva
  @Column({ name: "vendedor_id", type: "int" })
  vendedorId!: number;
  @ManyToOne(() => User, { eager: true, nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "vendedor_id" })
  vendedor!: User;

  // Dinero tomado como seña/reserva, en dólares (US$)
  @Column({ name: "monto", type: "decimal", precision: 16, scale: 2, default: 0 })
  monto!: number;

  // Precio de lista del lote al momento de reservar (en US$),
  // guardado para poder mostrar el valor de venta restante.
  @Column({
    name: "precio_lote",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  precioLote!: number;

  @Column({ name: "fecha_reserva", type: "date" })
  fechaReserva!: string;

  // Fecha de vencimiento de la reserva (opcional)
  @Column({ name: "vencimiento", type: "date", nullable: true })
  vencimiento!: string | null;

  @Column({ name: "observaciones", type: "text", nullable: true })
  observaciones!: string | null;

  @Column({ name: "planes_pago", type: "int", nullable: true })
  planesPagoId!: number | null;

  @ManyToOne(() => PlanPago, { eager: true, nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "planes_pago" })
  planesPago!: PlanPago | null;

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

  @Column({
    name: "bonificacion_importe",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  bonificacionImporte!: number;

  @Column({
    name: "bonificacion_porcentaje",
    type: "decimal",
    precision: 8,
    scale: 2,
    default: 0,
  })
  bonificacionPorcentaje!: number;

  @Column({
    name: "importe_financiado",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  importeFinanciado!: number;

  @Column({
    name: "valor_cuota",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  valorCuota!: number;

  @Column({
    name: "importe_interes",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  importeInteres!: number;

  @Column({ name: "anticipo", type: "decimal", precision: 16, scale: 2, default: 0 })
  anticipo!: number;

  @Column({
    name: "importe_total_a_pagar",
    type: "decimal",
    precision: 16,
    scale: 2,
    default: 0,
  })
  importeTotalAPagar!: number;

  @Column({ type: "enum", enum: ReservaEstado, default: ReservaEstado.ACTIVA })
  estado!: ReservaEstado;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 6 })
  createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "datetime", precision: 6 })
  updatedAt!: Date;
  @DeleteDateColumn({ name: "deleted_at", type: "datetime", precision: 6 })
  deletedAt?: Date;
}
