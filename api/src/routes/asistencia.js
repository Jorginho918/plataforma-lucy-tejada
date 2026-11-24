import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { exigirAccesoGrupo } from '../services/accesoGrupo.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { fechaIso, idNumero, ahoraLocal } from '../validators.js';

export const router = Router();

const putSchema = z.object({
  fecha: fechaIso,
  registros: z.array(z.object({ estudianteId: idNumero, estado: z.enum(['presente', 'ausente', 'excusa']) })).min(1),
});
const getSchema = z.object({ desde: fechaIso.optional(), hasta: fechaIso.optional() });

// Registro de asistencia de un día: solo el educador dueño del grupo (CAR-07).
router.put('/:id/asistencia', requireAuth(), requireRole('educador'), (req, res) => {
  const db = req.app.locals.db;
  const grupo = exigirAccesoGrupo(db, req.user, idNumero.parse(req.params.id));
  const { fecha, registros } = putSchema.parse(req.body);
  if (fecha > ahoraLocal().slice(0, 10)) throw new HttpError(400, 'FECHA_FUTURA', 'No se puede registrar asistencia de una fecha futura');

  const activa = db.prepare("SELECT 1 FROM matriculas WHERE grupo_id = ? AND estudiante_id = ? AND estado = 'Activa'");
  for (const r of registros) {
    if (!activa.get(grupo.id, r.estudianteId)) {
      throw new HttpError(400, 'ESTUDIANTE_NO_MATRICULADO', `El estudiante ${r.estudianteId} no está matriculado en este grupo`);
    }
  }
  const guardar = db.prepare(
    `INSERT INTO asistencias (grupo_id, estudiante_id, fecha, estado) VALUES (?,?,?,?)
     ON CONFLICT (grupo_id, estudiante_id, fecha) DO UPDATE SET estado = excluded.estado`,
  );
  db.transaction(() => registros.forEach((r) => guardar.run(grupo.id, r.estudianteId, fecha, r.estado)))();
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'asistencia_registrada', entidad: 'grupos', entidadId: grupo.id, detalle: { fecha, registros: registros.length } });
  res.json({ guardados: registros.length });
});

router.get('/:id/asistencia', requireAuth(), requireRole('educador', 'administrativo', 'admin'), (req, res) => {
  const db = req.app.locals.db;
  const grupo = exigirAccesoGrupo(db, req.user, idNumero.parse(req.params.id), { permitirAdministracion: true });
  const { desde, hasta } = getSchema.parse(req.query);
  const registros = db
    .prepare(
      `SELECT a.fecha, a.estudiante_id, u.nombre, a.estado
       FROM asistencias a JOIN usuarios u ON u.id = a.estudiante_id
       WHERE a.grupo_id = ? AND (? IS NULL OR a.fecha >= ?) AND (? IS NULL OR a.fecha <= ?)
       ORDER BY a.fecha, u.nombre`,
    )
    .all(grupo.id, desde ?? null, desde ?? null, hasta ?? null, hasta ?? null)
    .map((f) => ({ fecha: f.fecha, estudianteId: f.estudiante_id, estudianteNombre: f.nombre, estado: f.estado }));
  res.json({ registros });
});
