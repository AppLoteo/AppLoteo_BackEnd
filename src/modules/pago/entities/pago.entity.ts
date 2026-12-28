import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import type { Venta } from "../../venta/entities/venta.entity.js";
import type { User } from "../../usuario/entities/user.entity.js";
import type { PagoCuota } from "../../pago-cuota/entities/pago-cuota.entity.js";
import type { PagoMedio } from "../../pago-medio/entities/pago-medio.entity.js";

export enum Moneda {
  ARS = "ARS",
  USD = "USD",
}

@Entity("pagos")
export class Pago {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: "venta_id", type: "int" })
  ventaId!: number;

  @ManyToOne("Venta", {
    eager: true,
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "venta_id" })
  venta!: Venta;

  @Column({ name: "usuario_id", type: "int", nullable: true })
  usuarioId!: number | null;

  @ManyToOne("User", {
    eager: true,
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "usuario_id" })
  usuario!: User | null;

  @Column({ name: "fecha_pago", type: "date" })
  fechaPago!: string;

  @Column({ name: "importe_total", type: "decimal", precision: 16, scale: 2 })
  importeTotal!: number;

  @Column({ type: "enum", enum: Moneda, default: Moneda.USD })
  moneda!: Moneda;

  @Column({
    name: "cotizacion_dolar",
    type: "decimal",
    precision: 16,
    scale: 4,
    nullable: true,
  })
  cotizacionDolar!: number | null;

  @Column({ name: "pesos", type: "decimal", precision: 16, scale: 2, default: 0 })
  pesos!: number;

  @Column({ name: "transferencia_bancaria", type: "decimal", precision: 16, scale: 2, default: 0 })
  transferenciaBancaria!: number;

  @Column({ name: "tarjeta_de_debito", type: "decimal", precision: 16, scale: 2, default: 0 })
  tarjetaDeDebito!: number;

  @Column({ name: "tarjeta_de_credito", type: "decimal", precision: 16, scale: 2, default: 0 })
  tarjetaDeCredito!: number;

  @Column({ name: "deposito_bancario", type: "decimal", precision: 16, scale: 2, default: 0 })
  depositoBancario!: number;

  @Column({ name: "mercado_pago", type: "decimal", precision: 16, scale: 2, default: 0 })
  mercadoPago!: number;

  @Column({ name: "bitcoin_cripto", type: "decimal", precision: 16, scale: 2, default: 0 })
  bitcoinCripto!: number;

  @Column({ name: "dolar_cripto_usdt_usdc", type: "decimal", precision: 16, scale: 2, default: 0 })
  dolarCriptoUsdtUsdc!: number;

  @Column({ name: "dolares", type: "decimal", precision: 16, scale: 2, default: 0 })
  dolares!: number;

  @Column({ name: "cheque", type: "decimal", precision: 16, scale: 2, default: 0 })
  cheque!: number;

  @Column({ type: "text", nullable: true })
  observaciones!: string | null;

  @Column({
    name: "comprobante_url",
    type: "varchar",
    length: 500,
    nullable: true,
  })
  comprobanteUrl!: string | null;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 6 })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "datetime", precision: 6 })
  updatedAt!: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "datetime", precision: 6 })
  deletedAt?: Date;

  @OneToMany("PagoMedio", "pago", { cascade: true })
  mediosPago?: PagoMedio[];

  @OneToMany("PagoCuota", "pago", { cascade: true })
  pagosCuotas?: PagoCuota[];
}
