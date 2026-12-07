import { randomInt } from "crypto";
import bcrypt from "bcryptjs";

export const MAX_CODE_ATTEMPTS = 5;
export const CONFIRM_CODE_TTL_MINUTES = 24 * 60;
export const RESET_CODE_TTL_MINUTES = 15;
export const RESEND_COOLDOWN_MS = 60 * 1000;

export function generateNumericCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += String(randomInt(0, 10));
  }
  return code;
}

export function hashSecret(secret: string): Promise<string> {
  return bcrypt.hash(secret, 10);
}

export function verifySecret(secret: string, hash: string): Promise<boolean> {
  if (!hash) return Promise.resolve(false);
  return bcrypt.compare(secret, hash);
}

export function isDevelopment(): boolean {
  return process.env.NODE_ENV !== "production";
}
