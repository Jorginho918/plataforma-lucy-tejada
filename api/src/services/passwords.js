import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';

const COSTO = process.env.NODE_ENV === 'test' ? 4 : 10;
const ESPECIALES = '!@#$%&*?-_+';

export const hashPassword = (plano) => bcrypt.hash(plano, COSTO);
export const verifyPassword = (plano, hash) => bcrypt.compare(plano, hash);

/** Devuelve el mensaje de error de la política de contraseñas, o null si es válida. */
export function validarPolitica(plano) {
  if (typeof plano !== 'string' || plano.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (!/[A-Z]/.test(plano)) return 'La contraseña debe incluir una letra mayúscula';
  if (!/[0-9]/.test(plano)) return 'La contraseña debe incluir un número';
  if (!/[^A-Za-z0-9]/.test(plano)) return 'La contraseña debe incluir un carácter especial';
  return null;
}

const elegir = (texto) => texto[randomInt(texto.length)];

/** Clave temporal aleatoria de 10 caracteres que cumple la política. */
export function generarClaveTemporal() {
  const alfabeto = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const chars = [elegir('ABCDEFGHJKLMNPQRSTUVWXYZ'), elegir('23456789'), elegir(ESPECIALES)];
  while (chars.length < 10) chars.push(elegir(alfabeto));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
