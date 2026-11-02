import { PartialType } from "@nestjs/swagger";
import { CreateReservaDto } from "./create-reserva.dto.js";

export class UpdateReservaDto extends PartialType(CreateReservaDto) {}
