import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../usuario/entities/user.entity.js";

/**
 * Token para recuperar / definir la contraseña.
 * Se usa tanto para "olvidé mi contraseña" como para el correo de
 * bienvenida que recibe el cliente cuando se lo da de alta.
 */
@Entity("password_resets")
export class PasswordReset {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: "user_id", type: "int" })
  userId!: number;
  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  // Token aleatorio que viaja en el link del correo.
  @Column({ type: "varchar", length: 128, unique: true })
  token!: string;

  // Código de 6 dígitos hasheado (recuperación por código).
  @Column({ name: "code_hash", type: "varchar", length: 255, nullable: true })
  codeHash!: string | null;

  @Column({ type: "int", default: 0 })
  attempts!: number;

  @Column({ type: "boolean", default: false })
  verified!: boolean;

  @Column({ name: "expires_at", type: "datetime" })
  expiresAt!: Date;

  @Column({ name: "used", type: "boolean", default: false })
  used!: boolean;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 6 })
  createdAt!: Date;
}
