import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { MoreThan, Repository } from "typeorm";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { ConfigService } from "@nestjs/config";
import { PasswordReset } from "./entities/password-reset.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { MailService } from "../../common/mail/mail.service.js";
import { ResponseDTO } from "../../common/dto/response.dto.js";

@Injectable()
export class CuentaService {
  private readonly logger = new Logger("CuentaService");

  constructor(
    @InjectRepository(PasswordReset)
    private readonly resets: Repository<PasswordReset>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  private frontUrl(): string {
    return (
      this.config.get<string>("FRONTEND_URL") ||
      this.config.get<string>("CORS_ORIGIN") ||
      "http://localhost:5173"
    ).replace(/\/+$/, "");
  }

  private buildLink(token: string): string {
    return `${this.frontUrl()}/reset-password?token=${token}`;
  }

  /** Genera y guarda un token de reseteo para un usuario. Devuelve el token. */
  private async createToken(userId: number, hours = 24): Promise<string> {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    await this.resets.save(
      this.resets.create({ userId, token, expiresAt, used: false }),
    );
    return token;
  }

  /** Genera una contraseña por defecto legible. */
  generateDefaultPassword(): string {
    // Ej: "Lote-5F3A9C"
    return "Lote-" + randomBytes(3).toString("hex").toUpperCase();
  }

  /**
   * "Olvidé mi contraseña": siempre responde OK (no revela si el mail existe).
   * Si el email existe, crea un token y manda el correo con el link.
   */
  async forgotPassword(email: string): Promise<ResponseDTO> {
    const user = await this.users.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    if (user) {
      const token = await this.createToken(user.id);
      const link = this.buildLink(token);
      await this.mail.send({
        to: user.email,
        subject: "Recuperar contraseña - AppLoteo",
        html: this.resetHtml(user.nombre, link),
        text:
          `Hola ${user.nombre}, para cambiar tu contraseña ingresá a este ` +
          `enlace (vence en 24 horas): ${link}`,
      });
    }
    return {
      statusCode: HttpStatus.OK,
      message:
        "Si el correo está registrado, te enviamos un enlace para " +
        "recuperar la contraseña.",
    };
  }

  /** Define la nueva contraseña a partir de un token válido. */
  async resetPassword(token: string, password: string): Promise<ResponseDTO> {
    const reset = await this.resets.findOne({
      where: { token, used: false, expiresAt: MoreThan(new Date()) },
    });
    if (!reset)
      throw new BadRequestException(
        "El enlace no es válido o ya venció. Pedí uno nuevo.",
      );
    const user = await this.users.findOne({ where: { id: reset.userId } });
    if (!user) throw new BadRequestException("El usuario ya no existe.");

    user.passwordHash = await bcrypt.hash(password, 10);
    await this.users.save(user);
    reset.used = true;
    await this.resets.save(reset);
    return {
      statusCode: HttpStatus.OK,
      message: "Contraseña actualizada. Ya podés iniciar sesión.",
    };
  }

  /** Verifica si un token sigue siendo válido (para la pantalla de reseteo). */
  async checkToken(token: string): Promise<ResponseDTO<{ valido: boolean }>> {
    const reset = await this.resets.findOne({
      where: { token, used: false, expiresAt: MoreThan(new Date()) },
    });
    return {
      statusCode: HttpStatus.OK,
      message: reset ? "Token válido" : "Token inválido o vencido",
      data: { valido: !!reset },
    };
  }

  /**
   * Correo de bienvenida al crear un cliente: le avisa la contraseña por
   * defecto y le da un enlace para cambiarla por una propia.
   */
  async sendWelcomeClient(user: User, tempPassword: string): Promise<boolean> {
    const token = await this.createToken(user.id, 72);
    const link = this.buildLink(token);
    return this.mail.send({
      to: user.email,
      subject: "Tu cuenta en AppLoteo",
      html: this.welcomeHtml(user.nombre, user.dni, tempPassword, link),
      text:
        `Hola ${user.nombre}, se creó tu cuenta en AppLoteo.\n` +
        `Usuario (DNI): ${user.dni}\n` +
        `Contraseña provisoria: ${tempPassword}\n` +
        `Para elegir tu propia contraseña entrá acá (vence en 72 h): ${link}`,
    });
  }

  private resetHtml(nombre: string, link: string): string {
    return `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#1f2937">
        <h2>Recuperar contraseña</h2>
        <p>Hola ${this.esc(nombre)}, recibimos un pedido para cambiar tu
        contraseña en <b>AppLoteo</b>.</p>
        <p>
          <a href="${this.esc(link)}"
             style="background:#2563eb;color:#fff;padding:10px 18px;
             border-radius:8px;text-decoration:none;display:inline-block">
            Cambiar mi contraseña
          </a>
        </p>
        <p>El enlace vence en 24 horas. Si no fuiste vos, ignorá este correo.</p>
      </div>`;
  }

  private welcomeHtml(
    nombre: string,
    dni: string,
    pass: string,
    link: string,
  ): string {
    return `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#1f2937">
        <h2>¡Bienvenido/a a AppLoteo!</h2>
        <p>Hola ${this.esc(nombre)}, se creó tu cuenta. Estos son tus datos
        para ingresar:</p>
        <ul>
          <li><b>Usuario (DNI):</b> ${this.esc(dni)}</li>
          <li><b>Contraseña provisoria:</b> ${this.esc(pass)}</li>
        </ul>
        <p>Te recomendamos elegir tu propia contraseña desde este enlace:</p>
        <p>
          <a href="${this.esc(link)}"
             style="background:#16a34a;color:#fff;padding:10px 18px;
             border-radius:8px;text-decoration:none;display:inline-block">
            Elegir mi contraseña
          </a>
        </p>
        <p>Después ingresá al login con tu DNI y la contraseña elegida.</p>
      </div>`;
  }

  private esc(s: string): string {
    return String(s || "").replace(
      /[&<>"']/g,
      (c) =>
        (
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }) as Record<string, string>
        )[c] as string,
    );
  }
}
