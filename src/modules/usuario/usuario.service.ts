
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";

import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import bcrypt from "bcryptjs";

import { User } from "./entities/user.entity.js";
import { CreateUsuarioDto } from "./dto/create-usuario.dto.js";
import { UpdateUsuarioDto } from "./dto/update-usuario.dto.js";

import { ResponseDTO } from "../../common/dto/response.dto.js";
import { PaginationDto } from "../../common/dto/pagination.dto.js";
import { publicUser } from "../../common/utils/user.mapper.js";
import {
  ensureUpdateData,
  resolveOrder,
} from "../../common/utils/crud.js";

import { CuentaService } from "../cuenta/cuenta.service.js";

@Injectable()
export class UsuarioService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,

    private readonly cuenta: CuentaService,
  ) {}

  // ---------------------------------------------------
  // DETECTAR ERRORES DE DUPLICACIÓN
  // ---------------------------------------------------

  private esErrorDuplicado(error: any): boolean {
    const code =
      error?.code ||
      error?.driverError?.code;

    return (
      code === "ER_DUP_ENTRY" ||
      code === "23505"
    );
  }

  private manejarError(error: any, mensaje: string): never {
    if (error instanceof HttpException) {
      throw error;
    }

    if (this.esErrorDuplicado(error)) {
      throw new BadRequestException(
        "El DNI o correo electrónico ya se encuentra registrado.",
      );
    }

    // No exponer detalles internos de la base de datos.
    throw new InternalServerErrorException(mensaje);
  }

  // ---------------------------------------------------
  // OBTENER USUARIOS
  // ---------------------------------------------------

  async findAll(
    query: PaginationDto,
  ): Promise<ResponseDTO<ReturnType<typeof publicUser>[]>> {
    const order = resolveOrder(
      this.users,
      query.orderby,
    ) ?? {
      apellido: "ASC",
    };

    const users = await this.users.find({
      skip: query.skip,
      take: query.limit,
      relations: ["role"],
      order: order as any,
    });

    return {
      statusCode: HttpStatus.OK,
      message: "Usuarios obtenidos correctamente",
      data: users.map(publicUser),
    };
  }

  // ---------------------------------------------------
  // OBTENER USUARIO POR ID
  // ---------------------------------------------------

  async getById(
    id: number,
  ): Promise<ResponseDTO<ReturnType<typeof publicUser>>> {
    const user = await this.users.findOne({
      where: { id },
      relations: ["role"],
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado");
    }

    return {
      statusCode: HttpStatus.OK,
      message: "Usuario obtenido correctamente",
      data: publicUser(user),
    };
  }

  // ---------------------------------------------------
  // CREAR USUARIO
  // ---------------------------------------------------

  async create(
    dto: CreateUsuarioDto,
  ): Promise<ResponseDTO<ReturnType<typeof publicUser>>> {
    try {
      const { password, ...userData } = dto;

      // Si no se proporciona contraseña, se genera una provisoria.
      const autoPassword = !password;
      const tempPassword =
        password || this.cuenta.generateDefaultPassword();

      const passwordHash = await bcrypt.hash(
        tempPassword,
        10,
      );

      const user = this.users.create({
        ...userData,
        passwordHash,
      });

      const saved = await this.users.save(user);

      const full = await this.users.findOneOrFail({
        where: { id: saved.id },
        relations: ["role"],
      });

      const esCliente = (full.role?.nombre || "")
        .toUpperCase()
        .includes("CLIENTE");

      // El correo no debe impedir que se complete el alta.
      let correoEnviado = false;

      if (esCliente && autoPassword) {
        try {
          await this.cuenta.sendWelcomeClient(
            full,
            tempPassword,
          );

          correoEnviado = true;
        } catch (error) {
          // El cliente ya fue creado.
          // El fallo del correo no revierte el alta.
          correoEnviado = false;
        }
      }

      let message = "Usuario creado correctamente";

      if (esCliente && autoPassword) {
        message = correoEnviado
          ? "Cliente creado. Se le envió la contraseña provisoria por correo."
          : "Cliente creado, pero no se pudo enviar el correo de bienvenida.";
      }

      return {
        statusCode: HttpStatus.CREATED,
        message,
        data: publicUser(full),
      };
    } catch (error: any) {
      this.manejarError(
        error,
        "Error interno al crear el usuario.",
      );
    }
  }

  // ---------------------------------------------------
  // ACTUALIZAR USUARIO
  // ---------------------------------------------------

  async update(
    id: number,
    dto: UpdateUsuarioDto,
  ): Promise<ResponseDTO<ReturnType<typeof publicUser>>> {
    ensureUpdateData(dto);

    const user = await this.users.findOne({
      where: { id },
      relations: ["role"],
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado");
    }

    try {
      const data: any = { ...dto };

      // La contraseña nunca se guarda directamente.
      delete data.password;

      if (dto.password) {
        data.passwordHash = await bcrypt.hash(
          dto.password,
          10,
        );
      }

      this.users.merge(user, data);

      await this.users.save(user);

      const full = await this.users.findOneOrFail({
        where: { id },
        relations: ["role"],
      });

      return {
        statusCode: HttpStatus.OK,
        message: "Usuario actualizado correctamente",
        data: publicUser(full),
      };
    } catch (error: any) {
      this.manejarError(
        error,
        "Error interno al actualizar el usuario.",
      );
    }
  }

  // ---------------------------------------------------
  // ELIMINAR USUARIO
  // ---------------------------------------------------

  async remove(id: number): Promise<ResponseDTO> {
    const user = await this.users.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado");
    }

    try {
      await this.users.softRemove(user);

      return {
        statusCode: HttpStatus.OK,
        message: "Usuario eliminado correctamente",
      };
    } catch (error: any) {
      this.manejarError(
        error,
        "No se puede eliminar el usuario porque tiene registros relacionados.",
      );
    }
  }
}
