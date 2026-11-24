import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import {
  asignarMantenimiento, cambiarEstado, clasificarMantenimiento, crearMantenimiento,
  listarMantenimientos, obtenerMantenimiento, remitirMantenimiento,
} from '../services/mantenimiento.js';
import { LIMITE_BYTES, PATRON_NOMBRE, borrarSilencioso, guardarArchivo, validarArchivo } from '../services/evidencia.js';
import { idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth());

const SOLICITAN = ['solicitante_mantenimiento', 'resp_mantenimiento'];
const VEN = ['solicitante_mantenimiento', 'resp_mantenimiento', 'admin'];
const GESTIONAN = ['resp_mantenimiento', 'admin'];
const texto = z.string().trim();
const tipo = z.enum(['preventivo', 'correctivo']);

const crearSchema = z.object({
  escenarioId: idNumero.optional(),
  bienId: idNumero.optional(),
  descripcion: texto.min(1),
  tipo: tipo.optional(),
});
const filtros = z.object({
  estado: z.enum(['Pendiente', 'En revisión', 'Asignada/Remitida', 'En proceso', 'Finalizada']).optional(),
  tipo: tipo.optional(),
  escenarioId: idNumero.optional(),
});
const estadoSchema = z.object({ estado: texto.min(1), descripcion: texto.optional(), evidencia: texto.max(500).optional() });

// Subida en memoria (máx. 5 MB); el contenido se valida antes de escribir nada en disco.
const subir = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITE_BYTES, files: 1 } }).single('evidencia');

const puedeVer = (req, m) => !(req.user.rol === 'solicitante_mantenimiento' && m.solicitanteId !== req.user.id);

router.get('/', requireRole(...VEN), (req, res) => {
  const f = filtros.parse(req.query);
  const propias = req.user.rol === 'solicitante_mantenimiento' ? { solicitanteId: req.user.id } : {};
  res.json({ mantenimientos: listarMantenimientos(req.app.locals.db, { ...f, ...propias }) });
});

router.post('/', requireRole(...SOLICITAN), (req, res) => {
  const d = crearSchema.parse(req.body);
  res.status(201).json({ mantenimiento: crearMantenimiento(req.app.locals.db, d, req.user.id) });
});

// Descarga autenticada de la evidencia. Declarada antes de '/:id'.
router.get('/evidencias/:archivo', requireRole(...VEN), (req, res) => {
  const { archivo } = req.params;
  if (!PATRON_NOMBRE.test(archivo)) throw new HttpError(404, 'NO_ENCONTRADO', 'Archivo no encontrado');
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(archivo, { root: req.app.locals.uploadsDir }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: { code: 'NO_ENCONTRADO', message: 'Archivo no encontrado' } });
  });
});

router.get('/:id', requireRole(...VEN), (req, res) => {
  const m = obtenerMantenimiento(req.app.locals.db, idNumero.parse(req.params.id));
  if (!m) throw new HttpError(404, 'NO_ENCONTRADO', 'Solicitud de mantenimiento no encontrada');
  if (!puedeVer(req, m)) throw new HttpError(403, 'PROHIBIDO', 'No tienes acceso a esta solicitud');
  res.json({ mantenimiento: m });
});

router.post('/:id/clasificar', requireRole(...GESTIONAN), (req, res) => {
  const { tipo: t } = z.object({ tipo }).parse(req.body);
  res.json({ mantenimiento: clasificarMantenimiento(req.app.locals.db, idNumero.parse(req.params.id), t, req.user.id) });
});

router.post('/:id/asignar', requireRole(...GESTIONAN), (req, res) => {
  const { responsableId } = z.object({ responsableId: idNumero }).parse(req.body);
  res.json({ mantenimiento: asignarMantenimiento(req.app.locals.db, idNumero.parse(req.params.id), responsableId, req.user.id) });
});

router.post('/:id/remitir', requireRole(...GESTIONAN), (req, res) => {
  const { remitidoA } = z.object({ remitidoA: texto.min(1).max(200) }).parse(req.body);
  res.json({ mantenimiento: remitirMantenimiento(req.app.locals.db, idNumero.parse(req.params.id), remitidoA, req.user.id) });
});

// Cambio de estado; admite JSON o multipart con una evidencia opcional (archivo 'evidencia' o texto de referencia).
router.post('/:id/estado', requireRole(...GESTIONAN), subir, (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  const d = estadoSchema.parse(req.body ?? {});
  let guardado = null;
  let evidencia = d.evidencia ?? null;
  if (req.file) {
    const ext = validarArchivo(req.file);
    guardado = guardarArchivo(req.app.locals.uploadsDir, req.file, ext);
    evidencia = `/api/mantenimientos/evidencias/${guardado.nombre}`;
  }
  try {
    const m = cambiarEstado(db, id, d.estado, req.user.id, { descripcion: d.descripcion, evidencia });
    if (guardado) registrarAuditoria(db, { usuarioId: req.user.id, accion: 'evidencia_subida', entidad: 'mantenimientos', entidadId: id, detalle: { archivo: guardado.nombre } });
    res.json({ mantenimiento: m });
  } catch (e) {
    if (guardado) borrarSilencioso(guardado.ruta); // no dejar archivos huérfanos si el cambio falla
    throw e;
  }
});

/** Rutas de consulta que cuelgan de otros recursos (se montan en /api). */
export const historialRouter = Router();
// Se monta en /api: la autenticación va por ruta (no con `use`) para no interceptar rutas ajenas ni los 404.
const auth = requireAuth();

const bienPublico = (b) => ({ id: b.id, nombre: b.nombre, escenarioId: b.escenario_id, escenarioNombre: b.escenario_nombre });
const SELECT_BIEN = 'SELECT b.*, e.nombre AS escenario_nombre FROM bienes b LEFT JOIN escenarios e ON e.id = b.escenario_id';

historialRouter.get('/escenarios/:id/mantenimientos', auth, requireRole('resp_mantenimiento', 'resp_escenarios', 'admin'), (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  if (!db.prepare('SELECT 1 FROM escenarios WHERE id = ?').get(id)) throw new HttpError(404, 'NO_ENCONTRADO', 'Escenario no encontrado');
  res.json({ mantenimientos: listarMantenimientos(db, { escenarioId: id, conEventos: true }) });
});

historialRouter.get('/bienes/:id/mantenimientos', auth, requireRole('resp_mantenimiento', 'resp_escenarios', 'admin'), (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  if (!db.prepare('SELECT 1 FROM bienes WHERE id = ?').get(id)) throw new HttpError(404, 'NO_ENCONTRADO', 'Bien no encontrado');
  res.json({ mantenimientos: listarMantenimientos(db, { bienId: id, conEventos: true }) });
});

historialRouter.get('/bienes', auth, requireRole('solicitante_mantenimiento', 'resp_mantenimiento', 'resp_escenarios', 'admin'), (req, res) => {
  res.json({ bienes: req.app.locals.db.prepare(`${SELECT_BIEN} ORDER BY b.nombre`).all().map(bienPublico) });
});

historialRouter.post('/bienes', auth, requireRole('resp_mantenimiento', 'resp_escenarios', 'admin'), (req, res) => {
  const d = z.object({ nombre: texto.min(1), escenarioId: idNumero.optional() }).parse(req.body);
  const db = req.app.locals.db;
  if (d.escenarioId && !db.prepare('SELECT 1 FROM escenarios WHERE id = ?').get(d.escenarioId)) {
    throw new HttpError(404, 'ESCENARIO_NO_ENCONTRADO', 'El escenario no existe');
  }
  const info = db.prepare('INSERT INTO bienes (nombre, escenario_id) VALUES (?,?)').run(d.nombre, d.escenarioId ?? null);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'bien_creado', entidad: 'bienes', entidadId: Number(info.lastInsertRowid) });
  res.status(201).json({ bien: bienPublico(db.prepare(`${SELECT_BIEN} WHERE b.id = ?`).get(info.lastInsertRowid)) });
});
