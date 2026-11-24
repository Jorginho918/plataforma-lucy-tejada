import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { matricular, retirarMatricula, listarMatriculas } from '../services/matriculas.js';
import { idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth(), requireRole('administrativo', 'admin'));

const crearSchema = z.object({ estudianteId: idNumero, grupoId: idNumero });
const filtros = z.object({ grupoId: idNumero.optional(), estudianteId: idNumero.optional() });

router.get('/', (req, res) => {
  res.json({ matriculas: listarMatriculas(req.app.locals.db, filtros.parse(req.query)) });
});

router.post('/', (req, res) => {
  const db = req.app.locals.db;
  const m = matricular(db, crearSchema.parse(req.body));
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'matricula_creada', entidad: 'matriculas', entidadId: m.id, detalle: { grupoId: m.grupoId, estudianteId: m.estudianteId } });
  res.status(201).json({ matricula: m });
});

router.delete('/:id', (req, res) => {
  const db = req.app.locals.db;
  const m = retirarMatricula(db, idNumero.parse(req.params.id));
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'matricula_retirada', entidad: 'matriculas', entidadId: m.id });
  res.json({ matricula: m });
});
