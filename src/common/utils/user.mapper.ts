import { User } from "../../modules/usuario/entities/user.entity.js";

export function publicUser(user: User) {
  return {
    id: user.id,
    roleId: user.roleId,
    role: user.role?.nombre ?? null,
    nombre: user.nombre,
    apellido: user.apellido,
    dni: user.dni,
    email: user.email,
    telefono: user.telefono,
    telefono2: user.telefono2,
    email2: user.email2,
    domicilio: user.domicilio,
    emailVerificado: user.emailVerificado !== false,
  };
}
