import { Router } from 'express';
import { z } from 'zod';
import { HttpError, ah } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { firmarToken } from '../middleware/auth.js';
import { hashPassword, verifyPassword, validarPolitica } from '../services/passwords.js';
import { registrarAuditoria } from '../services/auditoria.js';

export const router = Router();

const loginSchema = z.object({ correo: z.string().min(1), clave: z.string().min(1) });
const cambioSchema = z.object({ claveActual: z.string().min(1), claveNueva: z.string().min(1) });

export const usuarioPublico = (u) => ({
  id: u.id,
  nombre: u.nombre,
  correo: u.correo,
  rol: u.rol,
  debeCambiarClave: !!u.debe_cambiar_clave,
});

router.post(
  '/login',
  ah(async (req, res) => {
    const { correo, clave } = loginSchema.parse(req.body);
    const db = req.app.locals.db;
    const u = db.prepare('SELECT * FROM usuarios WHERE correo = ?').get(correo);
    const valido = u && u.activo && (await verifyPassword(clave, u.clave_hash));
    if (!valido) {
      registrarAuditoria(db, { usuarioId: u?.id ?? null, accion: 'login_fallido', entidad: 'usuarios', entidadId: u?.id ?? null, detalle: { correo } });
      throw new HttpError(401, 'CREDENCIALES', 'Correo o contraseña incorrectos');
    }
    registrarAuditoria(db, { usuarioId: u.id, accion: 'login_exitoso', entidad: 'usuarios', entidadId: u.id });
    res.json({ token: firmarToken(u), usuario: usuarioPublico(u) });
  }),
);

router.get('/yo', requireAuth({ permitirClaveTemporal: true }), (req, res) => {
  const u = req.app.locals.db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.user.id);
  res.json({ usuario: usuarioPublico(u) });
});

router.post(
  '/cambiar-clave',
  requireAuth({ permitirClaveTemporal: true }),
  ah(async (req, res) => {
    const { claveActual, claveNueva } = cambioSchema.parse(req.body);
    const db = req.app.locals.db;
    const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.user.id);
    if (!(await verifyPassword(claveActual, u.clave_hash))) {
      throw new HttpError(401, 'CREDENCIALES', 'La clave actual no es correcta');
    }
    const problema = validarPolitica(claveNueva);
    if (problema) throw new HttpError(400, 'CLAVE_DEBIL', problema);
    if (claveNueva === claveActual) throw new HttpError(400, 'CLAVE_REPETIDA', 'La clave nueva debe ser distinta de la actual');
    db.prepare("UPDATE usuarios SET clave_hash=?, debe_cambiar_clave=0, modificado_en=datetime('now','localtime') WHERE id=?").run(
      await hashPassword(claveNueva),
      u.id,
    );
    registrarAuditoria(db, { usuarioId: u.id, accion: 'cambio_clave', entidad: 'usuarios', entidadId: u.id });
    res.json({ ok: true });
  }),
);
