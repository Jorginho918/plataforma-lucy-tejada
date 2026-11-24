import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { toCsv } from '../services/csv.js';
import { listarEstudiantes, filtrosSchema } from '../services/estudiantes.js';
import { obtenerGrupo } from '../services/grupos.js';
import { registrarAuditoria } from '../services/auditoria.js';
import { idNumero, ahoraLocal } from '../validators.js';

export const router = Router();
router.use(requireAuth(), requireRole('administrativo', 'admin'));

function enviarCsv(res, nombre, csv) {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${nombre}-${ahoraLocal().slice(0, 10)}.csv"`);
  res.send(csv);
}

const COLUMNAS_ESTUDIANTES = [
  { clave: 'nombre', titulo: 'Nombre' },
  { clave: 'documento', titulo: 'Documento' },
  { clave: 'genero', titulo: 'Género' },
  { clave: 'barrio', titulo: 'Barrio' },
  { clave: 'ciudadOrigen', titulo: 'Ciudad de origen' },
  { clave: 'telefono', titulo: 'Teléfono' },
  { clave: 'direccion', titulo: 'Dirección' },
  { clave: 'programa', titulo: 'Programa' },
  { clave: 'grupo', titulo: 'Grupo' },
];

router.get('/estudiantes.csv', (req, res) => {
  const db = req.app.locals.db;
  const filtros = filtrosSchema.parse(req.query);
  const matriculas = db.prepare(
    `SELECT p.nombre AS programa, g.nombre AS grupo FROM matriculas m
     JOIN grupos g ON g.id = m.grupo_id JOIN programas p ON p.id = g.programa_id
     WHERE m.estudiante_id = ? AND m.estado = 'Activa' ORDER BY p.nombre`,
  );
  const filas = listarEstudiantes(db, filtros).map((e) => {
    const ms = matriculas.all(e.id);
    return { ...e, programa: ms.map((m) => m.programa).join('; '), grupo: ms.map((m) => m.grupo).join('; ') };
  });
  registrarAuditoria(db, { usuarioId: req.user.id, accion: 'reporte_exportado', entidad: 'estudiantes', detalle: { filas: filas.length, filtros } });
  enviarCsv(res, 'estudiantes', toCsv(COLUMNAS_ESTUDIANTES, filas));
});

const asistenciaSchema = z.object({ grupoId: idNumero });

router.get('/asistencia.csv', (req, res) => {
  const db = req.app.locals.db;
  const { grupoId } = asistenciaSchema.parse(req.query);
  if (!obtenerGrupo(db, grupoId)) throw new HttpError(404, 'NO_ENCONTRADO', 'Grupo no encontrado');
  const filas = db
    .prepare(
      `SELECT a.fecha, u.nombre AS estudiante, a.estado FROM asistencias a
       JOIN usuarios u ON u.id = a.estudiante_id WHERE a.grupo_id = ? ORDER BY a.fecha, u.nombre`,
    )
    .all(grupoId);
  enviarCsv(res, `asistencia-grupo-${grupoId}`, toCsv([
    { clave: 'fecha', titulo: 'Fecha' },
    { clave: 'estudiante', titulo: 'Estudiante' },
    { clave: 'estado', titulo: 'Estado' },
  ], filas));
});
