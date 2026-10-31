import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { Transporter } from "nodemailer";

/**
 * Servicio de envío de correos.
 *
 * Lee la configuración SMTP de las variables de entorno (.env):
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
 *
 * Si no hay SMTP configurado, NO rompe la aplicación: deja un aviso en
 * la consola y devuelve false. Así el alta de clientes sigue funcionando
 * aunque todavía no se hayan cargado los datos del correo.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger("MailService");
  private transporter: Transporter | null = null;
  private checked = false;

  constructor(private readonly config: ConfigService) {}

  private getTransporter(): Transporter | null {
    if (this.checked) return this.transporter;
    this.checked = true;

    const host = this.config.get<string>("SMTP_HOST");
    const user = this.config.get<string>("SMTP_USER");
    const pass = this.config.get<string>("SMTP_PASS");

    if (!host || !user || !pass) {
      this.logger.warn(
        "SMTP no configurado (SMTP_HOST/SMTP_USER/SMTP_PASS). " +
          "Los correos NO se enviarán hasta cargar esos datos en el .env.",
      );
      this.transporter = null;
      return null;
    }

    const port = Number(this.config.get<string>("SMTP_PORT", "587"));
    const secure =
      String(this.config.get<string>("SMTP_SECURE", "")).toLowerCase() ===
        "true" || port === 465;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    this.logger.log(`SMTP configurado (${host}:${port}).`);
    return this.transporter;
  }

  get isConfigured(): boolean {
    return this.getTransporter() !== null;
  }

  /** Envía un correo. Devuelve true si se envió, false si no hay SMTP. */
  async send(opts: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<boolean> {
    const transporter = this.getTransporter();
    if (!transporter) {
      this.logger.warn(
        `No se envió el correo a ${opts.to} (SMTP sin configurar).`,
      );
      return false;
    }
    const from =
      this.config.get<string>("MAIL_FROM") ||
      this.config.get<string>("SMTP_USER") ||
      "no-reply@apploteo.local";
    try {
      await transporter.sendMail({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      });
      this.logger.log(`Correo enviado a ${opts.to}: ${opts.subject}`);
      return true;
    } catch (err: any) {
      this.logger.error(
        `Error enviando correo a ${opts.to}: ${err?.message || err}`,
      );
      return false;
    }
  }
}
