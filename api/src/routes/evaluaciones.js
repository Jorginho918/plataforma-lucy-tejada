import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { idNumero } from '../validators.js';

/** Rutas bajo /api/matriculas/:id/evaluaciones (se monta antes del router de matrículas). */
export const router = Router();
/** GET /api/indicadores */
export const indicadoresRouter = Router();

const crearSchema = z.object({
  indicadorId: idNumero,
  valoracion: z.enum(['Inicial', 'En proceso', 'Logrado', 'Destacado']),
  comentario: z.string().trim().optional(),
});

function cargarMatricula(db, id) {
  const m = db
    .prepare('SELECT m.id, m.estudiante_id, m.estado, g.educador_id FROM matriculas m JOIN grupos g ON g.id = m.grupo_id WHERE m.id = ?')
    .get(id);
  if (!m) throw new HttpError(404, 'NO_ENCONTRADO', 'Matrícula no encontrada');
  return m;
}

const SELECT = `SELECT e.id, i.nombre AS indicador, e.valoracion, e.comentario, e.fecha
                FROM evaluaciones e JOIN indicadores i ON i.id = e.indicador_id`;

indicadoresRouter.get('/', requireAuth(), (req, res) => {
  res.json({ indicadores: req.app.locals.db.prepare('SELECT id, nombre FROM indicadores ORDER BY id').all() });
});

router.get('/:id/evaluaciones', requireAuth(), (req, res) => {
  const db = req.app.locals.db;
  const m = cargarMatricula(db, idNumero.parse(req.params.id));
  const u = req.user;
  const permitido =
    u.rol === 'administrativo' || u.rol === 'admin' ||
    (u.rol === 'educador' && m.educador_id === u.id) ||
    (u.rol === 'estudiante' && m.estudiante_id === u.id);
  if (!permitido) throw new HttpError(403, 'PROHIBIDO', 'No tienes acceso a estas evaluaciones');
  res.json({ evaluaciones: db.prepare(`${SELECT} WHERE e.matricula_id = ? ORDER BY e.fecha DESC, e.id DESC`).all(m.id) });
});

// Evaluación cualitativa: solo el educador dueño del grupo (CAR-08).
router.post('/:id/evaluaciones', requireAuth(), requireRole('educador'), (req, res) => {
  const db = req.app.locals.db;
  const m = cargarMatricula(db, idNumero.parse(req.params.id));
  if (m.educador_id !== req.user.id) throw new HttpError(403, 'PROHIBIDO', 'No tienes acceso a este grupo');
  const d = crearSchema.parse(req.body);
  if (m.estado !== 'Activa') throw new HttpError(409, 'MATRICULA_NO_ACTIVA', 'La matrícula no está activa');
  if (!db.prepare('SELECT 1 FROM indicadores WHERE id = ?').get(d.indicadorId)) {
    throw new HttpError(400, 'INDICADOR_INEXISTENTE', 'El indicador indicado no existe');
  }
  const info = db
    .prepare('INSERT INTO evaluaciones (matricula_id, indicador_id, valoracion, comentario, educador_id) VALUES (?,?,?,?,?)')
    .run(m.id, d.indicadorId, d.valoracion, d.comentario ?? null, req.user.id);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'evaluacion_registrada', entidad: 'matriculas', entidadId: m.id });
  res.status(201).json({ evaluacion: db.prepare(`${SELECT} WHERE e.id = ?`).get(info.lastInsertRowid) });
});
