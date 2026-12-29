import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { MoreThan, Repository } from "typeorm";
import { JwtService } from "@nestjs/jwt";
import bcrypt from "bcryptjs";
import { User } from "../usuario/entities/user.entity.js";
import { Role } from "../rol/entities/rol.entity.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterClienteDto } from "./dto/register-cliente.dto.js";
import { publicUser } from "../../common/utils/user.mapper.js";
import { MailService } from "../../common/mail/mail.service.js";
import { EmailVerification } from "./entities/email-verification.entity.js";
import {
  CONFIRM_CODE_TTL_MINUTES,
  MAX_CODE_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  generateNumericCode,
  hashSecret,
  isDevelopment,
  verifySecret,
} from "./auth-code.util.js";

@Injectable()
export class AuthService {
  private readonly logger = new Logger("AuthService");

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(EmailVerification)
    private readonly verifications: Repository<EmailVerification>,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  private async findByDniWithPassword(dni: string) {
    return this.users
      .createQueryBuilder("u")
      .select("u")
      .addSelect("u.passwordHash")
      .leftJoinAndSelect("u.role", "role")
      .where("u.dni = :dni", { dni })
      .getOne();
  }

  async login(dto: LoginDto) {
    const u = await this.findByDniWithPassword(dto.dni.trim());
    if (!u) throw new UnauthorizedException("Usuario no encontrado por DNI");

    const valid = await bcrypt.compare(dto.password, u.passwordHash);
    if (!valid) throw new UnauthorizedException("La contraseña no coincide");

    if (u.emailVerificado === false) {
      throw new ForbiddenException({
        statusCode: 403,
        message:
          "Tu cuenta todavía no está confirmada. Revisá tu correo e ingresá el código de confirmación.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const token = this.jwt.sign({
      id: u.id,
      dni: u.dni,
      role: u.role.nombre,
    });

    return {
      statusCode: 200,
      message: "Inicio de sesión correcto",
      data: { access_token: token, user: publicUser(u) },
    };
  }

  async me(id: number) {
    const u = await this.users.findOne({ where: { id }, relations: ["role"] });
    if (!u) throw new UnauthorizedException("Usuario no encontrado");
    return {
      statusCode: 200,
      message: "Usuario autenticado obtenido correctamente",
      data: publicUser(u),
    };
  }

  async register(dto: RegisterClienteDto) {
    const email = dto.email.trim().toLowerCase();
    const dni = dto.dni.trim();

    const existente = await this.users.findOne({
      where: [{ email }, { dni }],
    });
    if (existente) {
      throw new BadRequestException(
        "El DNI o el correo electrónico ya se encuentra registrado.",
      );
    }

    const role = await this.roles.findOne({ where: { nombre: "CLIENTE" } });
    if (!role) {
      throw new InternalServerErrorException(
        "No se encontró el rol CLIENTE en el sistema.",
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = this.users.create({
      roleId: role.id,
      nombre: dto.nombre.trim(),
      apellido: dto.apellido.trim(),
      dni,
      email,
      telefono: dto.telefono.trim(),
      telefono2: null,
      email2: null,
      domicilio: null,
      passwordHash,
      emailVerificado: false,
      emailVerificadoEn: null,
    });
    const saved = await this.users.save(user);

    const enviado = await this.createVerificationCode(saved);
    if (!enviado) {
      this.logger.warn(
        `No se pudo enviar el código de confirmación a ${saved.email}.`,
      );
    }

    return {
      statusCode: 201,
      message:
        "Cuenta creada. Te enviamos un código de 6 dígitos para confirmar tu correo.",
      data: { email: saved.email },
    };
  }

  async verifyEmail(emailRaw: string, code: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = await this.users.findOne({ where: { email } });
    if (!user) {
      throw new BadRequestException("El código no es válido o ya venció.");
    }
    if (user.emailVerificado) {
      return {
        statusCode: 200,
        message: "La cuenta ya estaba confirmada. Podés iniciar sesión.",
      };
    }

    const verification = await this.verifications.findOne({
      where: {
        userId: user.id,
        used: false,
        expiresAt: MoreThan(new Date()),
      },
      order: { id: "DESC" },
    });
    if (!verification) {
      throw new BadRequestException("El código no es válido o ya venció.");
    }
    if (verification.attempts >= MAX_CODE_ATTEMPTS) {
      verification.used = true;
      await this.verifications.save(verification);
      throw new BadRequestException(
        "Superaste la cantidad de intentos. Pedí un código nuevo.",
      );
    }

    verification.attempts += 1;
    const ok = await verifySecret(code.trim(), verification.codeHash);
    if (!ok) {
      await this.verifications.save(verification);
      throw new BadRequestException("El código no es válido o ya venció.");
    }

    verification.used = true;
    await this.verifications.save(verification);

    user.emailVerificado = true;
    user.emailVerificadoEn = new Date();
    await this.users.save(user);

    return {
      statusCode: 200,
      message: "Cuenta confirmada. Ya podés iniciar sesión.",
    };
  }

  async resendVerification(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = await this.users.findOne({ where: { email } });

    if (user && !user.emailVerificado) {
      const reciente = await this.verifications.findOne({
        where: {
          userId: user.id,
          createdAt: MoreThan(new Date(Date.now() - RESEND_COOLDOWN_MS)),
        },
        order: { id: "DESC" },
      });
      if (reciente) {
        throw new BadRequestException(
          "Esperá un minuto antes de pedir otro código.",
        );
      }
      await this.verifications.update(
        { userId: user.id, used: false },
        { used: true },
      );
      await this.createVerificationCode(user);
    }

    return {
      statusCode: 200,
      message:
        "Si la cuenta existe y no está confirmada, te enviamos un nuevo código.",
    };
  }

  private async createVerificationCode(user: User): Promise<boolean> {
    const code = generateNumericCode(6);
    const codeHash = await hashSecret(code);
    const expiresAt = new Date(
      Date.now() + CONFIRM_CODE_TTL_MINUTES * 60 * 1000,
    );

    await this.verifications.save(
      this.verifications.create({
        userId: user.id,
        codeHash,
        expiresAt,
        used: false,
        attempts: 0,
      }),
    );

    if (isDevelopment()) {
      this.logger.log(`Código de confirmación para ${user.email}: ${code}`);
    }

    return this.mail.send({
      to: user.email,
      subject: "Confirmá tu cuenta - AppLoteo",
      html: this.confirmHtml(user.nombre, code),
      text:
        `Hola ${user.nombre}, tu código de confirmación es ${code}. ` +
        `Vence en 24 horas.`,
    });
  }

  private confirmHtml(nombre: string, code: string): string {
    return `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#1f2937">
        <h2>Confirmá tu cuenta</h2>
        <p>Hola ${this.esc(nombre)}, gracias por registrarte en
        <b>AppLoteo</b>.</p>
        <p>Tu código de confirmación es:</p>
        <p style="font-size:28px;letter-spacing:6px;font-weight:bold;
        background:#eef3f0;padding:12px 18px;border-radius:8px;
        display:inline-block">${this.esc(code)}</p>
        <p>El código vence en 24 horas. Si no fuiste vos, ignorá este correo.</p>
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
