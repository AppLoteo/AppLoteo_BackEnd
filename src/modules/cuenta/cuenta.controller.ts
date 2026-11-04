import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { CuentaService } from "./cuenta.service.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";

@ApiTags("Cuenta / Contraseñas")
@Controller("auth")
export class CuentaController {
  constructor(private readonly service: CuentaService) {}

  @Post("forgot-password")
  @ApiOperation({ summary: "Pedir enlace para recuperar la contraseña" })
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.service.forgotPassword(dto.email);
  }

  @Post("reset-password")
  @ApiOperation({ summary: "Definir una nueva contraseña con el token" })
  reset(@Body() dto: ResetPasswordDto) {
    return this.service.resetPassword(dto.token, dto.password);
  }

  @Get("reset-password/:token")
  @ApiOperation({ summary: "Verificar si un token sigue siendo válido" })
  check(@Param("token") token: string) {
    return this.service.checkToken(token);
  }
}
