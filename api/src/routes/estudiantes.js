import { Router } from 'express';
import { z } from 'zod';
import { HttpError, ah } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { crearUsuarioConClave } from '../services/usuarios.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { listarEstudiantes, obtenerEstudiante, filtrosSchema } from '../services/estudiantes.js';
import { fechaIso, idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth(), requireRole('administrativo', 'admin'));

const texto = z.string().trim().min(1);
const crearSchema = z.object({
  nombre: texto,
  correo: z.string().trim().email(),
  documento: texto,
  fechaNacimiento: fechaIso,
  genero: texto,
  telefono: z.string().trim().optional(),
  direccion: z.string().trim().optional(),
  barrio: z.string().trim().optional(),
  ciudadOrigen: z.string().trim().optional(),
});
const editarSchema = crearSchema.omit({ correo: true }).partial();

router.get('/', (req, res) => {
  const filtros = filtrosSchema.parse(req.query);
  res.json({ estudiantes: listarEstudiantes(req.app.locals.db, filtros) });
});

router.post(
  '/',
  ah(async (req, res) => {
    const d = crearSchema.parse(req.body);
    const db = req.app.locals.db;
    if (db.prepare('SELECT 1 FROM estudiantes WHERE documento = ?').get(d.documento)) {
      throw new HttpError(409, 'DOCUMENTO_DUPLICADO', 'Ya existe un estudiante con ese documento');
    }
    const { usuario, claveTemporal } = await crearUsuarioConClave(db, { nombre: d.nombre, correo: d.correo, rol: 'estudiante', telefono: d.telefono });
    try {
      db.prepare(
        `INSERT INTO estudiantes (usuario_id, documento, fecha_nacimiento, genero, telefono, direccion, barrio, ciudad_origen)
         VALUES (?,?,?,?,?,?,?,?)`,
      ).run(usuario.id, d.documento, d.fechaNacimiento, d.genero, d.telefono ?? null, d.direccion ?? null, d.barrio ?? null, d.ciudadOrigen ?? null);
    } catch (e) {
      db.prepare('DELETE FROM usuarios WHERE id = ?').run(usuario.id); // no dejar usuario huérfano
      throw e;
    }
    registrarAuditoria(db, { usuarioId: req.user.id, accion: 'estudiante_creado', entidad: 'estudiantes', entidadId: usuario.id });
    res.status(201).json({ estudiante: obtenerEstudiante(db, usuario.id), claveTemporal });
  }),
);

router.get('/:id', (req, res) => {
  const e = obtenerEstudiante(req.app.locals.db, idNumero.parse(req.params.id));
  if (!e) throw new HttpError(404, 'NO_ENCONTRADO', 'Estudiante no encontrado');
  res.json({ estudiante: e });
});

router.patch('/:id', (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  const d = editarSchema.parse(req.body);
  const actual = obtenerEstudiante(db, id);
  if (!actual) throw new HttpError(404, 'NO_ENCONTRADO', 'Estudiante no encontrado');
  if (d.documento && d.documento !== actual.documento && db.prepare('SELECT 1 FROM estudiantes WHERE documento = ?').get(d.documento)) {
    throw new HttpError(409, 'DOCUMENTO_DUPLICADO', 'Ya existe un estudiante con ese documento');
  }
  const n = { ...actual, ...d };
  db.prepare(
    `UPDATE estudiantes SET documento=?, fecha_nacimiento=?, genero=?, telefono=?, direccion=?, barrio=?, ciudad_origen=? WHERE usuario_id=?`,
  ).run(n.documento, n.fechaNacimiento, n.genero, n.telefono ?? null, n.direccion ?? null, n.barrio ?? null, n.ciudadOrigen ?? null, id);
  db.prepare("UPDATE usuarios SET nombre=?, telefono=?, modificado_en=datetime('now','localtime') WHERE id=?").run(n.nombre, n.telefono ?? null, id);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'estudiante_editado', entidad: 'estudiantes', entidadId: id });
  res.json({ estudiante: obtenerEstudiante(db, id) });
});
