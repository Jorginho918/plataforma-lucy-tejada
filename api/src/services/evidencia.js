import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { HttpError } from '../errors.js';

export const LIMITE_BYTES = 5 * 1024 * 1024;
export const PATRON_NOMBRE = /^[a-f0-9]{32}\.(png|jpe?g|pdf)$/;
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', pdf: 'application/pdf' };

// Firmas ("magic bytes") para no fiarse solo de la extensión ni del tipo declarado.
const FIRMAS = {
  png: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  pdf: (b) => b.length > 4 && b.subarray(0, 5).toString('latin1') === '%PDF-',
};
FIRMAS.jpeg = FIRMAS.jpg;

/** Extensión permitida (png, jpg, jpeg, pdf) o null. */
export function extensionPermitida(nombre) {
  const ext = /\.([a-z0-9]+)$/i.exec(nombre ?? '')?.[1]?.toLowerCase();
  return ext && MIME[ext] ? ext : null;
}

/** Valida tipo, extensión y contenido real de un archivo en memoria (multer). */
export function validarArchivo(archivo) {
  const ext = extensionPermitida(archivo.originalname);
  if (!ext || MIME[ext] !== archivo.mimetype) {
    throw new HttpError(400, 'ARCHIVO_NO_PERMITIDO', 'Solo se permiten imágenes (PNG, JPG) o PDF');
  }
  if (!FIRMAS[ext](archivo.buffer)) {
    throw new HttpError(400, 'ARCHIVO_INVALIDO', 'El contenido del archivo no corresponde a su tipo');
  }
  return ext === 'jpeg' ? 'jpg' : ext;
}

/** Guarda el archivo con nombre aleatorio y devuelve { nombre, ruta }. */
export function guardarArchivo(dir, archivo, ext) {
  mkdirSync(dir, { recursive: true });
  const nombre = `${randomBytes(16).toString('hex')}.${ext}`;
  const ruta = join(dir, nombre);
  writeFileSync(ruta, archivo.buffer);
  return { nombre, ruta };
}

export const borrarSilencioso = (ruta) => {
  try { unlinkSync(ruta); } catch { /* ya no existe */ }
};
