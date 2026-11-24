import { HttpError } from '../errors.js';

const SELECT = `
  SELECT m.id, m.estudiante_id, u.nombre AS estudiante_nombre, m.grupo_id, m.fecha, m.estado
  FROM matriculas m JOIN usuarios u ON u.id = m.estudiante_id`;

export const matriculaPublica = (f) => ({
  id: f.id,
  estudianteId: f.estudiante_id,
  estudianteNombre: f.estudiante_nombre,
  grupoId: f.grupo_id,
  fecha: f.fecha,
  estado: f.estado,
});

export const obtenerMatricula = (db, id) => {
  const f = db.prepare(`${SELECT} WHERE m.id = ?`).get(id);
  return f ? matriculaPublica(f) : null;
};

/**
 * Matricula a un estudiante en un grupo verificando cupo (CAR-04).
 * Todo ocurre en una transacción inmediata: nadie puede colarse entre el conteo y el insert.
 * Una matrícula retirada se reactiva en la misma fila.
 */
export function matricular(db, { estudianteId, grupoId }) {
  const operacion = db.transaction(() => {
    const grupo = db.prepare('SELECT id, cupo, activo FROM grupos WHERE id = ?').get(grupoId);
    if (!grupo) throw new HttpError(404, 'GRUPO_NO_ENCONTRADO', 'El grupo no existe');
    if (!db.prepare('SELECT 1 FROM estudiantes WHERE usuario_id = ?').get(estudianteId)) {
      throw new HttpError(404, 'ESTUDIANTE_NO_ENCONTRADO', 'El estudiante no existe');
    }
    if (!grupo.activo) throw new HttpError(409, 'GRUPO_INACTIVO', 'El grupo no está activo');
    const previa = db.prepare('SELECT id, estado FROM matriculas WHERE estudiante_id = ? AND grupo_id = ?').get(estudianteId, grupoId);
    if (previa?.estado === 'Activa') {
      throw new HttpError(409, 'MATRICULA_DUPLICADA', 'El estudiante ya está matriculado en este grupo');
    }
    const ocupados = db.prepare("SELECT COUNT(*) n FROM matriculas WHERE grupo_id = ? AND estado = 'Activa'").get(grupoId).n;
    if (ocupados >= grupo.cupo) throw new HttpError(409, 'CUPO_LLENO', 'El grupo no tiene cupos disponibles');
    if (previa) {
      db.prepare("UPDATE matriculas SET estado = 'Activa', fecha = date('now','localtime') WHERE id = ?").run(previa.id);
      return previa.id;
    }
    return Number(db.prepare('INSERT INTO matriculas (estudiante_id, grupo_id) VALUES (?,?)').run(estudianteId, grupoId).lastInsertRowid);
  });
  return obtenerMatricula(db, operacion.immediate());
}

/** Retira una matrícula activa y libera el cupo. */
export function retirarMatricula(db, id) {
  const m = db.prepare('SELECT id, estado FROM matriculas WHERE id = ?').get(id);
  if (!m) throw new HttpError(404, 'NO_ENCONTRADO', 'Matrícula no encontrada');
  if (m.estado === 'Retirada') throw new HttpError(409, 'YA_RETIRADA', 'La matrícula ya estaba retirada');
  db.prepare("UPDATE matriculas SET estado = 'Retirada' WHERE id = ?").run(id);
  return obtenerMatricula(db, id);
}

export function listarMatriculas(db, { grupoId, estudianteId } = {}) {
  const donde = [];
  const params = [];
  if (grupoId) { donde.push('m.grupo_id = ?'); params.push(grupoId); }
  if (estudianteId) { donde.push('m.estudiante_id = ?'); params.push(estudianteId); }
  const sql = `${SELECT} ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''} ORDER BY u.nombre`;
  return db.prepare(sql).all(...params).map(matriculaPublica);
}
