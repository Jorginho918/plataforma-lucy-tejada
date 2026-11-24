import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { fechaIso, idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth(), requireRole('admin'));

const filtros = z.object({
  usuarioId: idNumero.optional(),
  accion: z.string().trim().min(1).optional(),
  desde: fechaIso.optional(),
  hasta: fechaIso.optional(),
  limite: z.coerce.number().int().min(1).max(500).default(200),
});

/** Consulta de la bitácora de acciones y accesos (CAR-25). */
router.get('/', (req, res) => {
  const f = filtros.parse(req.query);
  const filas = req.app.locals.db
    .prepare(
      `SELECT a.id, a.fecha, a.usuario_id, u.nombre AS usuario_nombre, a.accion, a.entidad, a.entidad_id, a.detalle
       FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id
       WHERE (? IS NULL OR a.usuario_id = ?) AND (? IS NULL OR a.accion = ?)
         AND (? IS NULL OR substr(a.fecha, 1, 10) >= ?) AND (? IS NULL OR substr(a.fecha, 1, 10) <= ?)
       ORDER BY a.id DESC LIMIT ?`,
    )
    .all(f.usuarioId ?? null, f.usuarioId ?? null, f.accion ?? null, f.accion ?? null, f.desde ?? null, f.desde ?? null, f.hasta ?? null, f.hasta ?? null, f.limite);
  res.json({
    registros: filas.map((r) => ({
      id: r.id,
      fecha: r.fecha,
      usuarioId: r.usuario_id,
      usuarioNombre: r.usuario_nombre,
      accion: r.accion,
      entidad: r.entidad,
      entidadId: r.entidad_id,
      detalle: r.detalle,
    })),
  });
});
