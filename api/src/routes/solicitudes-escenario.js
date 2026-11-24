import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { aprobarSolicitud } from '../services/reservas.js';
import { listarSolicitudes, obtenerSolicitud, revisarSolicitud, rechazarSolicitud, finalizarSolicitud } from '../services/solicitudes.js';
import { fechaHora, idNumero, ahoraLocal } from '../validators.js';

export const router = Router();
router.use(requireAuth(), requireRole('solicitante_escenario', 'resp_escenarios', 'admin'));

const GESTORES = ['resp_escenarios', 'admin'];
const gestion = requireRole(...GESTORES);
const texto = z.string().trim();

const crearSchema = z.object({
  escenarioId: idNumero,
  inicio: fechaHora,
  fin: fechaHora,
  motivo: texto.min(1),
  referenciaSoporte: texto.optional(), // referencia o soporte básico (oficio, comprobante); no se gestiona el trámite
});
const filtros = z.object({ estado: z.enum(['Pendiente', 'En revisión', 'Aprobada', 'Rechazada', 'Finalizada']).optional(), escenarioId: idNumero.optional() });

router.get('/', (req, res) => {
  const f = filtros.parse(req.query);
  const propias = req.user.rol === 'solicitante_escenario' ? { solicitanteId: req.user.id } : {};
  res.json({ solicitudes: listarSolicitudes(req.app.locals.db, { ...f, ...propias }) });
});

router.get('/:id', (req, res) => {
  const s = obtenerSolicitud(req.app.locals.db, idNumero.parse(req.params.id));
  if (!s) throw new HttpError(404, 'NO_ENCONTRADO', 'Solicitud no encontrada');
  if (req.user.rol === 'solicitante_escenario' && s.solicitanteId !== req.user.id) {
    throw new HttpError(403, 'PROHIBIDO', 'No tienes acceso a esta solicitud');
  }
  res.json({ solicitud: s });
});

router.post('/', requireRole('solicitante_escenario'), (req, res) => {
  const d = crearSchema.parse(req.body);
  const db = req.app.locals.db;
  if (d.fin <= d.inicio) throw new HttpError(400, 'RANGO_INVALIDO', 'La hora de fin debe ser posterior a la de inicio');
  if (d.inicio < ahoraLocal()) throw new HttpError(400, 'FECHA_PASADA', 'No se pueden solicitar fechas que ya pasaron');
  const esc = db.prepare('SELECT id, activo FROM escenarios WHERE id = ?').get(d.escenarioId);
  if (!esc) throw new HttpError(404, 'ESCENARIO_NO_ENCONTRADO', 'El escenario no existe');
  if (!esc.activo) throw new HttpError(409, 'ESCENARIO_INACTIVO', 'El escenario no está disponible para solicitudes');
  const info = db
    .prepare('INSERT INTO solicitudes_escenario (escenario_id, solicitante_id, inicio, fin, motivo, referencia_soporte) VALUES (?,?,?,?,?,?)')
    .run(d.escenarioId, req.user.id, d.inicio, d.fin, d.motivo, d.referenciaSoporte ?? null);
  const id = Number(info.lastInsertRowid);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'solicitud_creada', entidad: 'solicitudes_escenario', entidadId: id });
  res.status(201).json({ solicitud: obtenerSolicitud(db, id) });
});

router.post('/:id/revisar', gestion, (req, res) => {
  res.json({ solicitud: revisarSolicitud(req.app.locals.db, idNumero.parse(req.params.id), req.user.id) });
});

router.post('/:id/aprobar', gestion, (req, res) => {
  const { observacion } = z.object({ observacion: texto.optional() }).parse(req.body ?? {});
  res.json({ solicitud: aprobarSolicitud(req.app.locals.db, idNumero.parse(req.params.id), req.user.id, observacion ?? null) });
});

router.post('/:id/rechazar', gestion, (req, res) => {
  const { observacion } = z.object({ observacion: texto.min(1, 'La observación es obligatoria al rechazar') }).parse(req.body ?? {});
  res.json({ solicitud: rechazarSolicitud(req.app.locals.db, idNumero.parse(req.params.id), req.user.id, observacion) });
});

router.post('/:id/finalizar', gestion, (req, res) => {
  const { encuestaSatisfaccion } = z.object({ encuestaSatisfaccion: texto.optional() }).parse(req.body ?? {});
  res.json({ solicitud: finalizarSolicitud(req.app.locals.db, idNumero.parse(req.params.id), req.user.id, encuestaSatisfaccion ?? null) });
});
