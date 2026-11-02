import { Global, Module } from "@nestjs/common";
import { MailService } from "./mail.service.js";

// Global: cualquier módulo puede inyectar MailService sin re-importarlo.
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
