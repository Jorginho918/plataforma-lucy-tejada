import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { hayConflicto } from '../services/reservas.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { fechaHora, fechaIso, idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth());

const GESTORES = ['resp_escenarios', 'admin'];
const publico = (e) => ({
  id: e.id,
  nombre: e.nombre,
  tipo: e.tipo,
  capacidad: e.capacidad,
  descripcion: e.descripcion,
  tarifaReferencia: e.tarifa_referencia,
  activo: !!e.activo,
});
const opcional = z.string().trim().optional();
const crearSchema = z.object({
  nombre: z.string().trim().min(1),
  tipo: z.string().trim().min(1),
  capacidad: z.number().int().positive(),
  descripcion: opcional,
  tarifaReferencia: opcional,
});
const editarSchema = crearSchema.partial().extend({ activo: z.boolean().optional() });

function cargar(db, id) {
  const e = db.prepare('SELECT * FROM escenarios WHERE id = ?').get(id);
  if (!e) throw new HttpError(404, 'NO_ENCONTRADO', 'Escenario no encontrado');
  return e;
}

router.get('/', (req, res) => {
  const todos = GESTORES.includes(req.user.rol);
  const filas = req.app.locals.db.prepare(`SELECT * FROM escenarios ${todos ? '' : 'WHERE activo = 1'} ORDER BY nombre`).all();
  res.json({ escenarios: filas.map(publico) });
});

router.get('/:id', (req, res) => {
  const e = cargar(req.app.locals.db, idNumero.parse(req.params.id));
  if (!e.activo && !GESTORES.includes(req.user.rol)) throw new HttpError(404, 'NO_ENCONTRADO', 'Escenario no encontrado');
  res.json({ escenario: publico(e) });
});

router.post('/', requireRole(...GESTORES), (req, res) => {
  const d = crearSchema.parse(req.body);
  const db = req.app.locals.db;
  const info = db
    .prepare('INSERT INTO escenarios (nombre, tipo, capacidad, descripcion, tarifa_referencia) VALUES (?,?,?,?,?)')
    .run(d.nombre, d.tipo, d.capacidad, d.descripcion ?? null, d.tarifaReferencia ?? null);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'escenario_creado', entidad: 'escenarios', entidadId: Number(info.lastInsertRowid) });
  res.status(201).json({ escenario: publico(cargar(db, Number(info.lastInsertRowid))) });
});

router.patch('/:id', requireRole(...GESTORES), (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  const d = editarSchema.parse(req.body);
  const a = cargar(db, id);
  db.prepare('UPDATE escenarios SET nombre=?, tipo=?, capacidad=?, descripcion=?, tarifa_referencia=?, activo=? WHERE id=?').run(
    d.nombre ?? a.nombre,
    d.tipo ?? a.tipo,
    d.capacidad ?? a.capacidad,
    d.descripcion ?? a.descripcion,
    d.tarifaReferencia ?? a.tarifa_referencia,
    d.activo === undefined ? a.activo : d.activo ? 1 : 0,
    id,
  );
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'escenario_editado', entidad: 'escenarios', entidadId: id });
  res.json({ escenario: publico(cargar(db, id)) });
});

const dispSchema = z.object({ fecha: fechaIso, inicio: fechaHora.optional(), fin: fechaHora.optional() });

const diaSiguiente = (fecha) => {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Disponibilidad de un escenario (CAR-13): franjas ocupadas del día y, opcionalmente, si un horario está libre. */
router.get('/:id/disponibilidad', (req, res) => {
  const db = req.app.locals.db;
  const e = cargar(db, idNumero.parse(req.params.id));
  const { fecha, inicio, fin } = dispSchema.parse(req.query);
  const ocupadas = db
    .prepare(
      `SELECT inicio, fin FROM reservas
       WHERE escenario_id = ? AND estado = 'Aprobada' AND inicio < ? AND fin > ? ORDER BY inicio`,
    )
    .all(e.id, `${diaSiguiente(fecha)}T00:00`, `${fecha}T00:00`);
  const respuesta = { escenario: publico(e), fecha, ocupadas };
  if ((inicio && !fin) || (!inicio && fin)) throw new HttpError(400, 'RANGO_INCOMPLETO', 'Indica inicio y fin juntos');
  if (inicio && fin) {
    if (fin <= inicio) throw new HttpError(400, 'RANGO_INVALIDO', 'La hora de fin debe ser posterior a la de inicio');
    respuesta.disponible = !hayConflicto(db, e.id, inicio, fin);
  }
  res.json(respuesta);
});
