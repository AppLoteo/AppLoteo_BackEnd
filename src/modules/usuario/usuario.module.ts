import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "./entities/user.entity.js";
import { UsuarioController } from "./usuario.controller.js";
import { UsuarioService } from "./usuario.service.js";
import { CuentaModule } from "../cuenta/cuenta.module.js";
@Module({
  imports: [TypeOrmModule.forFeature([User]), CuentaModule],
  controllers: [UsuarioController],
  providers: [UsuarioService],
  exports: [UsuarioService],
})
export class UsuarioModule {}
