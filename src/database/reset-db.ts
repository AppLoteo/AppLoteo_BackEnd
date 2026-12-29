import "reflect-metadata";
import { spawnSync } from "node:child_process";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";
import { config } from "dotenv";
import { DataSource } from "typeorm";

import { Role } from "../modules/rol/entities/rol.entity.js";
import { Loteo } from "../modules/loteo/entities/loteo.entity.js";
import { Manzana } from "../modules/manzana/entities/manzana.entity.js";
import { Servicio } from "../modules/servicio/entities/servicio.entity.js";
import { Lote } from "../modules/lote/entities/lote.entity.js";
import { LoteServicio } from "../modules/lote-servicio/entities/lote-servicio.entity.js";
import { PlanPago } from "../modules/plan/entities/plan.entity.js";
import { User } from "../modules/usuario/entities/user.entity.js";
import { Venta } from "../modules/venta/entities/venta.entity.js";
import { Cuota } from "../modules/cuota/entities/cuota.entity.js";
import { MedioPago } from "../modules/medio/entities/medio.entity.js";
import { Pago } from "../modules/pago/entities/pago.entity.js";
import { PagoCuota } from "../modules/pago-cuota/entities/pago-cuota.entity.js";
import { PagoMedio } from "../modules/pago-medio/entities/pago-medio.entity.js";
import { Reserva } from "../modules/reserva/entities/reserva.entity.js";
import { PasswordReset } from "../modules/cuenta/entities/password-reset.entity.js";

config();

const db = process.env.DB_DATABASE ?? "loteo_balcarce_norte";
const host = process.env.DB_HOST ?? "localhost";
const port = Number(process.env.DB_PORT ?? 3306);
const username = process.env.DB_USERNAME ?? "root";
const password = process.env.DB_PASSWORD ?? "";
const argumentos = new Set(process.argv.slice(2));

function validar() {
  if (!/^[A-Za-z0-9_]+$/.test(db)) {
    throw new Error(`Nombre de base de datos inválido: ${db}`);
  }

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Puerto de base de datos inválido: ${process.env.DB_PORT}`);
  }

  const permitidos = new Set([
    "localhost",
    "127.0.0.1",
    "::1",
    ...(process.env.DB_RESET_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((valor) => valor.trim())
      .filter(Boolean),
  ]);

  if (!permitidos.has(host)) {
    throw new Error(
      `Host ${host} no permitido para un reset. Configurá DB_RESET_ALLOWED_HOSTS si es intencional.`,
    );
  }
}

async function confirmar() {
  if (
    argumentos.has("--yes") ||
    process.env.DB_RESET_CONFIRM === db ||
    process.env.ALLOW_DB_RESET === "1"
  ) {
    return;
  }

  const interfaz = createInterface({ input, output });
  const respuesta = await interfaz.question(
    `Vas a BORRAR la base "${db}" en ${host}:${port}. Escribí el nombre para continuar: `,
  );
  interfaz.close();

  if (respuesta.trim() !== db) {
    throw new Error("Reset cancelado: la confirmación no coincide.");
  }
}

async function main() {
  validar();
  await confirmar();

  console.log(`[1/3] Borrando y creando la base "${db}" en ${host}:${port}...`);

  const servidor = new DataSource({
    type: "mysql",
    host,
    port,
    username,
    password,
  });

  await servidor.initialize();
  try {
    await servidor.query(`DROP DATABASE IF EXISTS \`${db}\``);
    await servidor.query(
      `CREATE DATABASE \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await servidor.destroy();
  }

  console.log("[2/3] Creando tablas desde las entidades de TypeORM...");

  const aplicacion = new DataSource({
    type: "mysql",
    host,
    port,
    username,
    password,
    database: db,
    entities: [
      Role,
      Loteo,
      Manzana,
      Servicio,
      Lote,
      PlanPago,
      User,
      Venta,
      LoteServicio,
      Cuota,
      MedioPago,
      Pago,
      PagoCuota,
      PagoMedio,
      Reserva,
      PasswordReset,
    ],
    synchronize: true,
  });

  await aplicacion.initialize();
  await aplicacion.destroy();

  console.log("[3/3] Ejecutando seeds...");

  // En producción (Docker) no existe tsx/src; usar el seed compilado.
  const resultado = spawnSync(
    process.execPath,
    ["--enable-source-maps", "dist/database/seeds/run-seeds.js"],
    { stdio: "inherit" },
  );

  if (resultado.status !== 0) {
    // Fallback para entorno local de desarrollo
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    const local = spawnSync(npm, ["run", "seed"], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (local.status !== 0) {
      throw new Error("Los seeds terminaron con errores.");
    }
  }

  console.log(`Listo. La base "${db}" fue recreada y sembrada.`);
}

main().catch((error) => {
  console.error("[db:reset] Error:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
