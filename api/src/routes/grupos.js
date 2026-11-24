import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { listarGrupos, obtenerGrupo } from '../services/grupos.js';
import { exigirAccesoGrupo } from '../services/accesoGrupo.js';
import { idNumero } from '../validators.js';

export const router = Router();
router.use(requireAuth());

const opcional = z.string().trim().optional();
const crearSchema = z.object({
  programaId: idNumero,
  nombre: z.string().trim().min(1),
  educadorId: idNumero,
  cupo: z.number().int().positive(),
  horario: opcional,
  salon: opcional,
  periodo: opcional,
});
const editarSchema = z.object({
  nombre: z.string().trim().min(1).optional(),
  educadorId: idNumero.optional(),
  cupo: z.number().int().positive().optional(),
  horario: opcional,
  salon: opcional,
  periodo: opcional,
  activo: z.boolean().optional(),
});
const escritura = requireRole('administrativo', 'admin');
const filtros = z.object({ programaId: idNumero.optional() });

function verificarReferencias(db, { programaId, educadorId }) {
  if (programaId !== undefined && !db.prepare('SELECT 1 FROM programas WHERE id = ?').get(programaId)) {
    throw new HttpError(400, 'PROGRAMA_INEXISTENTE', 'El programa indicado no existe');
  }
  if (educadorId !== undefined && !db.prepare('SELECT 1 FROM educadores WHERE usuario_id = ?').get(educadorId)) {
    throw new HttpError(400, 'EDUCADOR_INEXISTENTE', 'El educador indicado no existe');
  }
}

router.get('/', requireRole('administrativo', 'admin', 'educador'), (req, res) => {
  res.json({ grupos: listarGrupos(req.app.locals.db, filtros.parse(req.query)) });
});

// Estudiantes con matrícula activa en el grupo: educador dueño o personal administrativo.
router.get('/:id/estudiantes', (req, res) => {
  const db = req.app.locals.db;
  const grupo = exigirAccesoGrupo(db, req.user, idNumero.parse(req.params.id), { permitirAdministracion: true });
  const estudiantes = db
    .prepare(
      `SELECT u.id, u.nombre, e.documento, m.id AS matricula_id
       FROM matriculas m
       JOIN estudiantes e ON e.usuario_id = m.estudiante_id
       JOIN usuarios u ON u.id = m.estudiante_id
       WHERE m.grupo_id = ? AND m.estado = 'Activa' ORDER BY u.nombre`,
    )
    .all(grupo.id)
    .map((f) => ({ id: f.id, nombre: f.nombre, documento: f.documento, matriculaId: f.matricula_id }));
  res.json({ grupo, estudiantes });
});

router.post('/', escritura, (req, res) => {
  const d = crearSchema.parse(req.body);
  const db = req.app.locals.db;
  verificarReferencias(db, d);
  const info = db
    .prepare('INSERT INTO grupos (programa_id, nombre, educador_id, cupo, horario, salon, periodo) VALUES (?,?,?,?,?,?,?)')
    .run(d.programaId, d.nombre, d.educadorId, d.cupo, d.horario ?? null, d.salon ?? null, d.periodo ?? null);
  const id = Number(info.lastInsertRowid);
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'grupo_creado', entidad: 'grupos', entidadId: id });
  res.status(201).json({ grupo: obtenerGrupo(db, id) });
});

router.patch('/:id', escritura, (req, res) => {
  const db = req.app.locals.db;
  const id = idNumero.parse(req.params.id);
  const d = editarSchema.parse(req.body);
  const actual = obtenerGrupo(db, id);
  if (!actual) throw new HttpError(404, 'NO_ENCONTRADO', 'Grupo no encontrado');
  verificarReferencias(db, d);
  if (d.cupo !== undefined && d.cupo < actual.cupoOcupado) {
    throw new HttpError(409, 'CUPO_MENOR_OCUPADOS', `El cupo no puede ser menor a los ${actual.cupoOcupado} estudiantes matriculados`);
  }
  db.prepare('UPDATE grupos SET nombre=?, educador_id=?, cupo=?, horario=?, salon=?, periodo=?, activo=? WHERE id=?').run(
    d.nombre ?? actual.nombre,
    d.educadorId ?? actual.educadorId,
    d.cupo ?? actual.cupo,
    d.horario ?? actual.horario,
    d.salon ?? actual.salon,
    d.periodo ?? actual.periodo,
    d.activo === undefined ? (actual.activo ? 1 : 0) : d.activo ? 1 : 0,
    id,
  );
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'grupo_editado', entidad: 'grupos', entidadId: id });
  res.json({ grupo: obtenerGrupo(db, id) });
});
