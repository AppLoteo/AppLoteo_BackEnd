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
import {
  MAX_CODE_ATTEMPTS,
  RESET_CODE_TTL_MINUTES,
  generateNumericCode,
  hashSecret,
  isDevelopment,
  verifySecret,
} from "../auth/auth-code.util.js";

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
      this.resets.create({
        userId,
        token,
        expiresAt,
        used: false,
        verified: true,
      }),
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
   * Si el email existe, genera un código de 6 dígitos y lo envía por correo.
   */
  async forgotPassword(email: string): Promise<ResponseDTO> {
    const user = await this.users.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    if (user) {
      await this.createResetCode(user);
    }
    return {
      statusCode: HttpStatus.OK,
      message:
        "Si el correo está registrado, te enviamos un código de 6 dígitos " +
        "para recuperar la contraseña.",
    };
  }

  /** Genera y envía un código de recuperación, guardando solo su hash. */
  private async createResetCode(user: User): Promise<void> {
    const code = generateNumericCode(6);
    const codeHash = await hashSecret(code);
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(
      Date.now() + RESET_CODE_TTL_MINUTES * 60 * 1000,
    );

    await this.resets.update(
      { userId: user.id, used: false },
      { used: true },
    );
    await this.resets.save(
      this.resets.create({
        userId: user.id,
        token,
        codeHash,
        expiresAt,
        used: false,
        attempts: 0,
        verified: false,
      }),
    );

    if (isDevelopment()) {
      this.logger.log(`Código de recuperación para ${user.email}: ${code}`);
    }

    await this.mail.send({
      to: user.email,
      subject: "Recuperar contraseña - AppLoteo",
      html: this.resetHtml(user.nombre, code),
      text:
        `Hola ${user.nombre}, tu código para recuperar la contraseña es ` +
        `${code}. Vence en ${RESET_CODE_TTL_MINUTES} minutos.`,
    });
  }

  /** Valida el código y devuelve el token que habilita el cambio. */
  async verifyResetCode(
    email: string,
    code: string,
  ): Promise<ResponseDTO<{ resetToken: string }>> {
    const user = await this.users.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) {
      throw new BadRequestException("El código no es válido o ya venció.");
    }

    const reset = await this.resets.findOne({
      where: {
        userId: user.id,
        used: false,
        expiresAt: MoreThan(new Date()),
      },
      order: { id: "DESC" },
    });
    if (!reset || !reset.codeHash) {
      throw new BadRequestException("El código no es válido o ya venció.");
    }
    if (reset.attempts >= MAX_CODE_ATTEMPTS) {
      reset.used = true;
      await this.resets.save(reset);
      throw new BadRequestException(
        "Superaste la cantidad de intentos. Pedí un código nuevo.",
      );
    }

    reset.attempts += 1;
    const ok = await verifySecret(code.trim(), reset.codeHash);
    if (!ok) {
      await this.resets.save(reset);
      throw new BadRequestException("El código no es válido o ya venció.");
    }

    reset.verified = true;
    await this.resets.save(reset);

    return {
      statusCode: HttpStatus.OK,
      message: "Código verificado. Ya podés definir tu nueva contraseña.",
      data: { resetToken: reset.token },
    };
  }

  /** Define la nueva contraseña a partir de un código verificado. */
  async resetPassword(token: string, password: string): Promise<ResponseDTO> {
    const reset = await this.resets.findOne({
      where: { token, used: false, expiresAt: MoreThan(new Date()) },
    });
    if (!reset)
      throw new BadRequestException(
        "El código no es válido o ya venció. Pedí uno nuevo.",
      );
    if (!reset.verified)
      throw new BadRequestException(
        "Primero tenés que validar el código recibido por correo.",
      );

    const user = await this.users.findOne({ where: { id: reset.userId } });
    if (!user) throw new BadRequestException("El usuario ya no existe.");

    user.passwordHash = await bcrypt.hash(password, 10);
    await this.users.save(user);
    reset.used = true;
    reset.codeHash = null;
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

  private resetHtml(nombre: string, code: string): string {
    return `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#1f2937">
        <h2>Recuperar contraseña</h2>
        <p>Hola ${this.esc(nombre)}, recibimos un pedido para cambiar tu
        contraseña en <b>AppLoteo</b>.</p>
        <p>Tu código de verificación es:</p>
        <p style="font-size:28px;letter-spacing:6px;font-weight:bold;
        background:#eef3f0;padding:12px 18px;border-radius:8px;
        display:inline-block">${this.esc(code)}</p>
        <p>El código vence en ${RESET_CODE_TTL_MINUTES} minutos. Si no fuiste
        vos, ignorá este correo.</p>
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
