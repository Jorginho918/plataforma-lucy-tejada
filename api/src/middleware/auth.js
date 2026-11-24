import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

const SECRETO = process.env.JWT_SECRET ?? 'lucytejada-prototipo-secreto';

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
