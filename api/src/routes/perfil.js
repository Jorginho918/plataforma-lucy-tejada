import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';

export const router = Router();
router.use(requireAuth());

// Solo se pueden cambiar estos datos; zod descarta cualquier otra clave (rol, correo...).
const schema = z.object({ nombre: z.string().trim().min(1).optional(), telefono: z.string().trim().optional() });

const perfil = (db, id) => {
  const u = db.prepare('SELECT id, nombre, correo, rol, telefono FROM usuarios WHERE id = ?').get(id);
  return { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, telefono: u.telefono };
};

router.get('/', (req, res) => res.json({ perfil: perfil(req.app.locals.db, req.user.id) }));

router.patch('/', (req, res) => {
  const db = req.app.locals.db;
  const d = schema.parse(req.body);
  const actual = perfil(db, req.user.id);
  const telefono = d.telefono ?? actual.telefono;
  db.prepare("UPDATE usuarios SET nombre=?, telefono=?, modificado_en=datetime('now','localtime') WHERE id=?").run(d.nombre ?? actual.nombre, telefono, req.user.id);
  db.prepare('UPDATE estudiantes SET telefono=? WHERE usuario_id=?').run(telefono, req.user.id);
  db.prepare('UPDATE educadores SET telefono=? WHERE usuario_id=?').run(telefono, req.user.id);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'perfil_actualizado', entidad: 'usuarios', entidadId: req.user.id });
  res.json({ perfil: perfil(db, req.user.id) });
});
