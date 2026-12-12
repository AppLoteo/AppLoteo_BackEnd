import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Reserva } from "./entities/reserva.entity.js";
import { Lote } from "../lote/entities/lote.entity.js";
import { User } from "../usuario/entities/user.entity.js";
import { PlanPago } from "../plan/entities/plan.entity.js";
import { ReservaController } from "./reserva.controller.js";
import { ReservaService } from "./reserva.service.js";

@Module({
  imports: [TypeOrmModule.forFeature([Reserva, Lote, User, PlanPago])],
  controllers: [ReservaController],
  providers: [ReservaService],
  exports: [ReservaService],
})
export class ReservaModule {}
