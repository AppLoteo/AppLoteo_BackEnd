import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PasswordReset } from "./entities/password-reset.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { CuentaService } from "./cuenta.service.js";
import { CuentaController } from "./cuenta.controller.js";

@Module({
  imports: [TypeOrmModule.forFeature([PasswordReset, User])],
  controllers: [CuentaController],
  providers: [CuentaService],
  exports: [CuentaService],
})
export class CuentaModule {}
