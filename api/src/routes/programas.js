import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth());

const crearSchema = z.object({ nombre: z.string().trim().min(1), descripcion: z.string().trim().optional() });
const editarSchema = z.object({ nombre: z.string().trim().min(1).optional(), descripcion: z.string().trim().optional(), activo: z.boolean().optional() });
const publico = (p) => ({ id: p.id, nombre: p.nombre, descripcion: p.descripcion, activo: !!p.activo });
const escritura = requireRole('administrativo', 'admin');

router.get('/', requireRole('administrativo', 'admin', 'educador'), (req, res) => {
  const filas = req.app.locals.db.prepare('SELECT * FROM programas ORDER BY nombre').all();
  res.json({ programas: filas.map(publico) });
});

router.post('/', escritura, (req, res) => {
  const d = crearSchema.parse(req.body);
  const db = req.app.locals.db;
  if (db.prepare('SELECT 1 FROM programas WHERE nombre = ? COLLATE NOCASE').get(d.nombre)) {
    throw new HttpError(409, 'PROGRAMA_DUPLICADO', 'Ya existe un programa con ese nombre');
  }
  const info = db.prepare('INSERT INTO programas (nombre, descripcion) VALUES (?,?)').run(d.nombre, d.descripcion ?? null);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'programa_creado', entidad: 'programas', entidadId: Number(info.lastInsertRowid) });
  res.status(201).json({ programa: publico(db.prepare('SELECT * FROM programas WHERE id = ?').get(info.lastInsertRowid)) });
});

router.patch('/:id', escritura, (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  const d = editarSchema.parse(req.body);
  const actual = db.prepare('SELECT * FROM programas WHERE id = ?').get(id);
  if (!actual) throw new HttpError(404, 'NO_ENCONTRADO', 'Programa no encontrado');
  if (d.nombre && d.nombre.toLowerCase() !== actual.nombre.toLowerCase() && db.prepare('SELECT 1 FROM programas WHERE nombre = ? COLLATE NOCASE').get(d.nombre)) {
    throw new HttpError(409, 'PROGRAMA_DUPLICADO', 'Ya existe un programa con ese nombre');
  }
  db.prepare('UPDATE programas SET nombre=?, descripcion=?, activo=? WHERE id=?').run(
    d.nombre ?? actual.nombre,
    d.descripcion ?? actual.descripcion,
    d.activo === undefined ? actual.activo : d.activo ? 1 : 0,
    id,
  );
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'programa_editado', entidad: 'programas', entidadId: id });
  res.json({ programa: publico(db.prepare('SELECT * FROM programas WHERE id = ?').get(id)) });
});
