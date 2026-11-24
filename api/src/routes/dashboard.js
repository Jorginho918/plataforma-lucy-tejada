import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const router = Router();
router.use(requireAuth(), requireRole('administrativo', 'admin'));

// Valoración cualitativa → puntaje (solo para promediar el nivel de avance).
const PUNTAJE = "CASE e.valoracion WHEN 'Inicial' THEN 1 WHEN 'En proceso' THEN 2 WHEN 'Logrado' THEN 3 ELSE 4 END";

/** Indicadores simples para el personal administrativo (CAR-11). */
router.get('/', (req, res) => {
  const db = req.app.locals.db;
  const todos = (sql) => db.prepare(sql).all();
  const uno = (sql) => db.prepare(sql).get();

  res.json({
    matriculasPorPrograma: todos(
      `SELECT p.id AS programaId, p.nombre AS programa, COUNT(m.id) AS total
       FROM programas p LEFT JOIN grupos g ON g.programa_id = p.id
       LEFT JOIN matriculas m ON m.grupo_id = g.id AND m.estado = 'Activa'
       GROUP BY p.id ORDER BY p.nombre`,
    ),
    matriculasPorGrupo: todos(
      `SELECT g.id AS grupoId, g.nombre AS grupo, p.nombre AS programa, COUNT(m.id) AS total
       FROM grupos g JOIN programas p ON p.id = g.programa_id
       LEFT JOIN matriculas m ON m.grupo_id = g.id AND m.estado = 'Activa'
       GROUP BY g.id ORDER BY p.nombre, g.nombre`,
    ),
    matriculasPorGenero: todos(
      `SELECT e.genero AS genero, COUNT(DISTINCT e.usuario_id) AS total
       FROM estudiantes e JOIN matriculas m ON m.estudiante_id = e.usuario_id AND m.estado = 'Activa'
       GROUP BY e.genero ORDER BY e.genero`,
    ),
    asistenciaPromedioPorGrupo: todos(
      `SELECT g.id AS grupoId, g.nombre AS grupo, ROUND(100.0 * SUM(a.estado = 'presente') / COUNT(*), 1) AS porcentaje
       FROM grupos g JOIN asistencias a ON a.grupo_id = g.id GROUP BY g.id ORDER BY g.nombre`,
    ),
    asistenciaPorPrograma: todos(
      `SELECT p.nombre AS programa, ROUND(100.0 * SUM(a.estado = 'presente') / COUNT(*), 1) AS porcentaje
       FROM programas p JOIN grupos g ON g.programa_id = p.id JOIN asistencias a ON a.grupo_id = g.id
       GROUP BY p.id ORDER BY p.nombre`,
    ),
    asistenciaPorEducador: todos(
      `SELECT u.nombre AS educador, ROUND(100.0 * SUM(a.estado = 'presente') / COUNT(*), 1) AS porcentaje
       FROM grupos g JOIN usuarios u ON u.id = g.educador_id JOIN asistencias a ON a.grupo_id = g.id
       GROUP BY g.educador_id ORDER BY u.nombre`,
    ),
    asistenciaPorMes: todos(
      `SELECT substr(fecha, 1, 7) AS mes, ROUND(100.0 * SUM(estado = 'presente') / COUNT(*), 1) AS porcentaje
       FROM asistencias GROUP BY mes ORDER BY mes`,
    ),
    evaluacionesPorNivel: todos(
      `SELECT valoracion, COUNT(*) AS total FROM evaluaciones
       GROUP BY valoracion ORDER BY CASE valoracion WHEN 'Inicial' THEN 1 WHEN 'En proceso' THEN 2 WHEN 'Logrado' THEN 3 ELSE 4 END`,
    ),
    evaluacionesPorPrograma: todos(
      `SELECT p.nombre AS programa, ROUND(AVG(${PUNTAJE}), 2) AS promedio
       FROM evaluaciones e JOIN matriculas m ON m.id = e.matricula_id JOIN grupos g ON g.id = m.grupo_id
       JOIN programas p ON p.id = g.programa_id GROUP BY p.id ORDER BY p.nombre`,
    ),
    desercionPorPrograma: todos(
      `SELECT p.nombre AS programa,
              SUM(CASE WHEN m.estado = 'Retirada' THEN 1 ELSE 0 END) AS retirados,
              SUM(CASE WHEN m.estado = 'Activa' THEN 1 ELSE 0 END) AS activos
       FROM programas p LEFT JOIN grupos g ON g.programa_id = p.id LEFT JOIN matriculas m ON m.grupo_id = g.id
       GROUP BY p.id ORDER BY p.nombre`,
    ),
    programas: {
      estudiantes: uno("SELECT COUNT(DISTINCT estudiante_id) AS n FROM matriculas WHERE estado = 'Activa'").n,
      educadores: uno('SELECT COUNT(*) AS n FROM educadores').n,
      gruposActivos: uno('SELECT COUNT(*) AS n FROM grupos WHERE activo = 1').n,
    },
  });
});
