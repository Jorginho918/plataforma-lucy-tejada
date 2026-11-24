import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { HttpError } from '../errors.js';

/**
 * Secreto de firma de sesiones. Nunca hay un valor por defecto publicado en el código:
 * sin JWT_SECRET se genera uno aleatorio en cada arranque (las sesiones no sobreviven al reinicio).
 * Solo en pruebas se usa un valor fijo para que los tokens sean estables.
 */
export function obtenerSecreto(env = process.env) {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  if (env.NODE_ENV === 'test') return 'secreto-solo-para-pruebas-automaticas';
  return randomBytes(32).toString('hex');
}

const SECRETO = obtenerSecreto();
if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('Aviso: JWT_SECRET no está definido; se usa un secreto aleatorio y las sesiones se cierran al reiniciar el servidor.');
}

export function firmarToken({ id, rol }, opciones = {}) {
  return jwt.sign({ sub: id, rol }, SECRETO, { expiresIn: '8h', ...opciones });
}

/**
 * Exige sesión válida. Recarga el usuario de la base para respetar desactivaciones.
 * Con clave temporal pendiente solo deja pasar las rutas que pidan `permitirClaveTemporal`.
 */
export function requireAuth({ permitirClaveTemporal = false } = {}) {
  return (req, _res, next) => {
    try {
      const cabecera = req.headers.authorization ?? '';
      const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null;
      if (!token) throw new HttpError(401, 'SIN_SESION', 'Debes iniciar sesión');
      let payload;
      try {
        payload = jwt.verify(token, SECRETO);
      } catch {
        throw new HttpError(401, 'SESION_INVALIDA', 'La sesión no es válida o expiró');
      }
      const u = req.app.locals.db
        .prepare('SELECT id, nombre, rol, activo, debe_cambiar_clave FROM usuarios WHERE id = ?')
        .get(payload.sub);
      if (!u || !u.activo) throw new HttpError(401, 'SESION_INVALIDA', 'La sesión no es válida o expiró');
      if (u.debe_cambiar_clave && !permitirClaveTemporal) {
        throw new HttpError(403, 'CAMBIO_CLAVE_REQUERIDO', 'Debes cambiar tu clave temporal antes de continuar');
      }
      req.user = { id: u.id, nombre: u.nombre, rol: u.rol, debeCambiarClave: !!u.debe_cambiar_clave };
      next();
    } catch (e) {
      next(e);
    }
  };
}

/** Restringe la ruta a los roles indicados (siempre después de requireAuth). */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.rol)) {
      return next(new HttpError(403, 'PROHIBIDO', 'No tienes permiso para esta acción'));
    }
    next();
  };
}
