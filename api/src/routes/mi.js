import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { listarGrupos } from '../services/grupos.js';
import { obtenerEstudiante } from '../services/estudiantes.js';

export const router = Router();
router.use(requireAuth());

const perfilSchema = z.object({
  telefono: z.string().trim().optional(),
  direccion: z.string().trim().optional(),
  barrio: z.string().trim().optional(),
  ciudadOrigen: z.string().trim().optional(),
}); // zod descarta cualquier otra clave (documento, rol...)

router.get('/academico', requireRole('estudiante'), (req, res) => {
  const db = req.app.locals.db;
  const filas = db
    .prepare(
      `SELECT m.id, m.estado, g.nombre AS grupo, g.horario, g.salon, g.periodo,
              p.nombre AS programa, ue.nombre AS educador
       FROM matriculas m
       JOIN grupos g ON g.id = m.grupo_id
       JOIN programas p ON p.id = g.programa_id
       JOIN usuarios ue ON ue.id = g.educador_id
       WHERE m.estudiante_id = ? AND m.estado = 'Activa'
       ORDER BY p.nombre`,
    )
    .all(req.user.id);
  const evaluaciones = db.prepare(
    `SELECT i.nombre AS indicador, e.valoracion, e.comentario, e.fecha
     FROM evaluaciones e JOIN indicadores i ON i.id = e.indicador_id
     WHERE e.matricula_id = ? ORDER BY e.fecha DESC, e.id DESC LIMIT 10`,
  );
  res.json({ matriculas: filas.map((f) => ({ ...f, evaluaciones: evaluaciones.all(f.id) })) });
});

router.get('/perfil', requireRole('estudiante'), (req, res) => {
  res.json({ estudiante: obtenerEstudiante(req.app.locals.db, req.user.id) });
});

router.patch('/perfil', requireRole('estudiante'), (req, res) => {
  const db = req.app.locals.db;
  const d = perfilSchema.parse(req.body);
  const n = { ...obtenerEstudiante(db, req.user.id), ...d };
  db.prepare('UPDATE estudiantes SET telefono=?, direccion=?, barrio=?, ciudad_origen=? WHERE usuario_id=?').run(
    n.telefono ?? null, n.direccion ?? null, n.barrio ?? null, n.ciudadOrigen ?? null, req.user.id,
  );
  db.prepare("UPDATE usuarios SET telefono=?, modificado_en=datetime('now','localtime') WHERE id=?").run(n.telefono ?? null, req.user.id);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'perfil_actualizado', entidad: 'estudiantes', entidadId: req.user.id });
  res.json({ estudiante: obtenerEstudiante(db, req.user.id) });
});

router.get('/grupos', requireRole('educador'), (req, res) => {
  res.json({ grupos: listarGrupos(req.app.locals.db, { educadorId: req.user.id }) });
});
