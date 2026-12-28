export const MEDIOS_PAGO_COLUMNAS = [
  { nombre: "Pesos", columna: "pesos", propiedad: "pesos" },
  {
    nombre: "Transferencia bancaria",
    columna: "transferencia_bancaria",
    propiedad: "transferenciaBancaria",
  },
  {
    nombre: "Tarjeta de Débito",
    columna: "tarjeta_de_debito",
    propiedad: "tarjetaDeDebito",
  },
  {
    nombre: "Tarjeta de Crédito",
    columna: "tarjeta_de_credito",
    propiedad: "tarjetaDeCredito",
  },
  {
    nombre: "Deposito Bancario",
    columna: "deposito_bancario",
    propiedad: "depositoBancario",
  },
  {
    nombre: "Mercado Pago",
    columna: "mercado_pago",
    propiedad: "mercadoPago",
  },
  {
    nombre: "Bitcoin / Cripto",
    columna: "bitcoin_cripto",
    propiedad: "bitcoinCripto",
  },
  {
    nombre: "Dolar Cripto USDT/USDC",
    columna: "dolar_cripto_usdt_usdc",
    propiedad: "dolarCriptoUsdtUsdc",
  },
  { nombre: "Dolares", columna: "dolares", propiedad: "dolares" },
  { nombre: "Cheque", columna: "cheque", propiedad: "cheque" },
] as const;

export type MedioPagoColumna =
  (typeof MEDIOS_PAGO_COLUMNAS)[number]["columna"];

export type MedioPagoPropiedad =
  (typeof MEDIOS_PAGO_COLUMNAS)[number]["propiedad"];

export const COLUMNAS_MEDIOS_PAGO: readonly MedioPagoColumna[] =
  MEDIOS_PAGO_COLUMNAS.map((m) => m.columna);

const normalizar = (valor: string) =>
  String(valor ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function medioPagoPorNombre(nombre: string) {
  const buscado = normalizar(nombre);
  return (
    MEDIOS_PAGO_COLUMNAS.find((m) => normalizar(m.nombre) === buscado) ?? null
  );
}
