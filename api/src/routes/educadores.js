import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { crearUsuarioConClave } from '../services/usuarios.js';
import { registrarAuditoria } from '../services/auditoria.js';

export const router = Router();
router.use(requireAuth(), requireRole('administrativo', 'admin'));

const crearSchema = z.object({
  nombre: z.string().trim().min(1),
  correo: z.string().trim().email(),
  especialidad: z.string().trim().optional(),
  telefono: z.string().trim().optional(),
});

const educador = (f) => ({ id: f.id, nombre: f.nombre, correo: f.correo, especialidad: f.especialidad, telefono: f.telefono, activo: !!f.activo });
const SELECT = 'SELECT u.id, u.nombre, u.correo, u.activo, e.especialidad, e.telefono FROM educadores e JOIN usuarios u ON u.id = e.usuario_id';

router.get('/', (req, res) => {
  res.json({ educadores: req.app.locals.db.prepare(`${SELECT} ORDER BY u.nombre`).all().map(educador) });
});

router.post(
  '/',
  ah(async (req, res) => {
    const d = crearSchema.parse(req.body);
    const db = req.app.locals.db;
    const { usuario, claveTemporal } = await crearUsuarioConClave(db, { nombre: d.nombre, correo: d.correo, rol: 'educador', telefono: d.telefono });
    db.prepare('INSERT INTO educadores (usuario_id, especialidad, telefono) VALUES (?,?,?)').run(usuario.id, d.especialidad ?? null, d.telefono ?? null);
    registrarAuditoria(db, { usuarioId: req.user.id, accion: 'educador_creado', entidad: 'educadores', entidadId: usuario.id });
    res.status(201).json({ educador: educador(db.prepare(`${SELECT} WHERE u.id = ?`).get(usuario.id)), claveTemporal });
  }),
);
