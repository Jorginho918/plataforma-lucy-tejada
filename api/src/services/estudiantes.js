import { z } from 'zod';
import { idNumero } from '../validators.js';

const SELECT = `
  SELECT u.id, u.nombre, u.correo, u.activo,
         e.documento, e.fecha_nacimiento, e.genero, e.telefono, e.direccion, e.barrio, e.ciudad_origen
  FROM estudiantes e JOIN usuarios u ON u.id = e.usuario_id`;

export const estudiantePublico = (f) => ({
  id: f.id,
  nombre: f.nombre,
  correo: f.correo,
  activo: !!f.activo,
  documento: f.documento,
  fechaNacimiento: f.fecha_nacimiento,
  genero: f.genero,
  telefono: f.telefono,
  direccion: f.direccion,
  barrio: f.barrio,
  ciudadOrigen: f.ciudad_origen,
});

export const filtrosSchema = z.object({
  programaId: idNumero.optional(),
  grupoId: idNumero.optional(),
  barrio: z.string().trim().min(1).optional(),
  ciudad: z.string().trim().min(1).optional(),
  genero: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).optional(),
});

/** Lista estudiantes aplicando filtros básicos (CAR-09). `filtros` ya validado con filtrosSchema. */
export function listarEstudiantes(db, filtros = {}) {
  const donde = [];
  const params = [];
  if (filtros.genero) { donde.push('e.genero = ?'); params.push(filtros.genero); }
  if (filtros.barrio) { donde.push("e.barrio LIKE '%' || ? || '%'"); params.push(filtros.barrio); }
  if (filtros.ciudad) { donde.push("e.ciudad_origen LIKE '%' || ? || '%'"); params.push(filtros.ciudad); }
  if (filtros.q) {
    donde.push("(u.nombre LIKE '%' || ? || '%' OR e.documento LIKE '%' || ? || '%')");
    params.push(filtros.q, filtros.q);
  }
  if (filtros.grupoId) {
    donde.push("EXISTS (SELECT 1 FROM matriculas m WHERE m.estudiante_id = e.usuario_id AND m.estado='Activa' AND m.grupo_id = ?)");
    params.push(filtros.grupoId);
  }
  if (filtros.programaId) {
    donde.push(`EXISTS (SELECT 1 FROM matriculas m JOIN grupos g ON g.id = m.grupo_id
                WHERE m.estudiante_id = e.usuario_id AND m.estado='Activa' AND g.programa_id = ?)`);
    params.push(filtros.programaId);
  }
  const sql = `${SELECT} ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''} ORDER BY u.nombre`;
  return db.prepare(sql).all(...params).map(estudiantePublico);
}

export function obtenerEstudiante(db, id) {
  const f = db.prepare(`${SELECT} WHERE u.id = ?`).get(id);
  return f ? estudiantePublico(f) : null;
}
