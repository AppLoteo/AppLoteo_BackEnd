import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { ROLES_KEY } from "../decorators/roles.decorator.js";

// Normaliza un rol a su forma canonica. Asi "VENTA" (como lo guarda el seed)
// y "VENTAS" (como lo escriben algunos controllers) se tratan como lo mismo,
// y el permiso nunca se rompe por una diferencia de singular/plural.
const ROLE_ALIASES: Record<string, string> = {
  ADMIN: "ADMIN",
  ADMINISTRADOR: "ADMIN",
  ADMINISTRATOR: "ADMIN",
  SUPERADMIN: "ADMIN",

  VENTA: "VENTAS",
  VENTAS: "VENTAS",
  VENDEDOR: "VENTAS",
  VENDEDORA: "VENTAS",

  REPORTE: "REPORTES",
  REPORTES: "REPORTES",

  COBRANZA: "COBRANZA",
  COBRANZAS: "COBRANZA",
  COBRADOR: "COBRANZA",

  VENTAS_COBRANZA: "VENTAS_COBRANZA",
  "VENTAS/COBRANZA": "VENTAS_COBRANZA",
  "VENTAS-COBRANZA": "VENTAS_COBRANZA",
  VENTA_COBRANZA: "VENTAS_COBRANZA",
  "VENTAS Y COBRANZA": "VENTAS_COBRANZA",

  CLIENTE: "CLIENTE",
  CLIENTES: "CLIENTE",
};

// Un rol combinado hereda los permisos de sus roles base.
const ROLE_GRANTS: Record<string, string[]> = {
  VENTAS_COBRANZA: ["VENTAS", "COBRANZA"],
};

const canonicalRole = (role: unknown): string => {
  const r = String(role ?? "")
    .trim()
    .toUpperCase();
  return ROLE_ALIASES[r] ?? r;
};

const rolesFor = (role: unknown): string[] => {
  const canonical = canonicalRole(role);
  return [canonical, ...(ROLE_GRANTS[canonical] ?? [])];
};

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const roles = (Reflect.getMetadata(ROLES_KEY, context.getHandler()) ??
      Reflect.getMetadata(ROLES_KEY, context.getClass())) as
      | string[]
      | undefined;
    if (!roles?.length) return true;
    const user = context.switchToHttp().getRequest().user;
    const allowed = roles.map(canonicalRole);
    const userRoles = rolesFor(user?.role);
    if (!user || !userRoles.some((role) => allowed.includes(role)))
      throw new ForbiddenException(
        "No ten\u00e9s permisos para realizar esta operaci\u00f3n",
      );
    return true;
  }
}
