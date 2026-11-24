import { Router } from 'express';
import { z } from 'zod';
import { HttpError, ah } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../roles.js';
import { crearUsuarioConClave } from '../services/usuarios.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { usuarioPublico } from './auth.js';

export const router = Router();
router.use(requireAuth(), requireRole('admin'));

const crearSchema = z.object({
  nombre: z.string().trim().min(1),
  correo: z.string().trim().email(),
  rol: z.enum(ROLES),
  telefono: z.string().trim().optional(),
});
const editarSchema = z.object({
  nombre: z.string().trim().min(1).optional(),
  telefono: z.string().trim().optional(),
  rol: z.enum(ROLES).optional(),
  activo: z.boolean().optional(),
});

const listado = (u) => ({ ...usuarioPublico(u), telefono: u.telefono, activo: !!u.activo });

router.get('/', (req, res) => {
  const { rol, q } = req.query;
  const filas = req.app.locals.db
    .prepare(
      `SELECT * FROM usuarios WHERE (? IS NULL OR rol = ?)
         AND (? IS NULL OR nombre LIKE '%' || ? || '%' OR correo LIKE '%' || ? || '%')
       ORDER BY nombre`,
    )
    .all(rol ?? null, rol ?? null, q ?? null, q ?? null, q ?? null);
  res.json({ usuarios: filas.map(listado) });
});

// Estos roles necesitan además un perfil (tablas estudiantes/educadores): se crean desde sus propias secciones.
const CON_PERFIL = ['estudiante', 'educador'];

router.post(
  '/',
  ah(async (req, res) => {
    const datos = crearSchema.parse(req.body);
    if (CON_PERFIL.includes(datos.rol)) {
      throw new HttpError(400, 'ROL_CON_PERFIL', 'Los estudiantes y educadores se registran desde sus secciones (Estudiantes / Educadores), con su perfil completo');
    }
    const db = req.app.locals.db;
    const { usuario, claveTemporal } = await crearUsuarioConClave(db, datos);
    registrarAuditoria(db, { usuarioId: req.user.id, accion: 'usuario_creado', entidad: 'usuarios', entidadId: usuario.id, detalle: { rol: usuario.rol } });
    res.status(201).json({ usuario: usuarioPublico(usuario), claveTemporal });
  }),
);

router.patch('/:id', (req, res) => {
  const db = req.app.locals.db;
  const id = Number(req.params.id);
  const datos = editarSchema.parse(req.body);
  const actual = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  if (!actual) throw new HttpError(404, 'NO_ENCONTRADO', 'Usuario no encontrado');
  if (datos.activo === false && id === req.user.id) {
    throw new HttpError(409, 'AUTO_DESACTIVACION', 'No puedes desactivar tu propia cuenta');
  }
  if (datos.rol !== undefined && datos.rol !== actual.rol) {
    if (id === req.user.id) throw new HttpError(409, 'AUTO_CAMBIO_ROL', 'No puedes cambiar tu propio rol: el sistema podría quedarse sin administrador');
    if (CON_PERFIL.includes(actual.rol) || CON_PERFIL.includes(datos.rol)) {
      throw new HttpError(409, 'ROL_NO_CAMBIABLE', 'No se puede cambiar el rol de estudiantes o educadores, ni asignar esos roles a otra cuenta');
    }
  }
  db.prepare(
    `UPDATE usuarios SET nombre=?, telefono=?, rol=?, activo=?, modificado_en=datetime('now','localtime') WHERE id=?`,
  ).run(
    datos.nombre ?? actual.nombre,
    datos.telefono ?? actual.telefono,
    datos.rol ?? actual.rol,
    datos.activo === undefined ? actual.activo : datos.activo ? 1 : 0,
    id,
  );
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'usuario_editado', entidad: 'usuarios', entidadId: id, detalle: datos });
  res.json({ usuario: listado(db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id)) });
});
