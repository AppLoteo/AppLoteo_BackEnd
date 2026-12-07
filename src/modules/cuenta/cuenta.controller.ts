import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { CuentaService } from "./cuenta.service.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { VerifyResetCodeDto } from "./dto/verify-reset-code.dto.js";

@ApiTags("Cuenta / Contraseñas")
@Controller("auth")
export class CuentaController {
  constructor(private readonly service: CuentaService) {}

  @Post("forgot-password")
  @ApiOperation({ summary: "Pedir código para recuperar la contraseña" })
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.service.forgotPassword(dto.email);
  }

  @Post("verify-reset-code")
  @ApiOperation({ summary: "Validar el código de recuperación" })
  verify(@Body() dto: VerifyResetCodeDto) {
    return this.service.verifyResetCode(dto.email, dto.code);
  }

  @Post("reset-password")
  @ApiOperation({ summary: "Definir una nueva contraseña con el token validado" })
  reset(@Body() dto: ResetPasswordDto) {
    return this.service.resetPassword(dto.token, dto.password);
  }

  @Get("reset-password/:token")
  @ApiOperation({ summary: "Verificar si un token sigue siendo válido" })
  check(@Param("token") token: string) {
    return this.service.checkToken(token);
  }
}
