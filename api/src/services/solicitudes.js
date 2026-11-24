import { HttpError } from '../errors.js';
import { registrarAuditoria } from './auditoria.js';

const SELECT = `
  SELECT s.*, e.nombre AS escenario_nombre, u.nombre AS solicitante_nombre
  FROM solicitudes_escenario s
  JOIN escenarios e ON e.id = s.escenario_id
  JOIN usuarios u ON u.id = s.solicitante_id`;

export const solicitudPublica = (f) => ({
  id: f.id,
  escenarioId: f.escenario_id,
  escenarioNombre: f.escenario_nombre,
  solicitanteId: f.solicitante_id,
  solicitanteNombre: f.solicitante_nombre,
  inicio: f.inicio,
  fin: f.fin,
  motivo: f.motivo,
  estado: f.estado,
  referenciaSoporte: f.referencia_soporte,
  observacionRevision: f.observacion_revision,
  encuestaSatisfaccion: f.encuesta_satisfaccion,
  creadoEn: f.creado_en,
});

export function obtenerSolicitud(db, id) {
  const f = db.prepare(`${SELECT} WHERE s.id = ?`).get(id);
  return f ? solicitudPublica(f) : null;
}

/** Lista solicitudes. `solicitanteId` limita a las de esa persona. */
export function listarSolicitudes(db, { solicitanteId, estado, escenarioId } = {}) {
  const donde = [];
  const params = [];
  if (solicitanteId) { donde.push('s.solicitante_id = ?'); params.push(solicitanteId); }
  if (estado) { donde.push('s.estado = ?'); params.push(estado); }
  if (escenarioId) { donde.push('s.escenario_id = ?'); params.push(escenarioId); }
  const sql = `${SELECT} ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''} ORDER BY s.inicio DESC, s.id DESC`;
  return db.prepare(sql).all(...params).map(solicitudPublica);
}

function cargar(db, id) {
  const s = db.prepare('SELECT * FROM solicitudes_escenario WHERE id = ?').get(id);
  if (!s) throw new HttpError(404, 'NO_ENCONTRADO', 'Solicitud no encontrada');
  return s;
}
const invalida = (accion, estado) => new HttpError(409, 'TRANSICION_INVALIDA', `No se puede ${accion} una solicitud en estado ${estado}`);

/** Pendiente → En revisión. */
export function revisarSolicitud(db, id, usuarioId) {
  const s = cargar(db, id);
  if (s.estado !== 'Pendiente') throw invalida('pasar a revisión', s.estado);
  db.prepare("UPDATE solicitudes_escenario SET estado='En revisión', revisado_por=? WHERE id=?").run(usuarioId, id);
  registrarAuditoria(db, { usuarioId, accion: 'solicitud_revisada', entidad: 'solicitudes_escenario', entidadId: id });
  return obtenerSolicitud(db, id);
}

/** Pendiente | En revisión → Rechazada (la observación es obligatoria). */
export function rechazarSolicitud(db, id, usuarioId, observacion) {
  const s = cargar(db, id);
  if (!['Pendiente', 'En revisión'].includes(s.estado)) throw invalida('rechazar', s.estado);
  db.prepare("UPDATE solicitudes_escenario SET estado='Rechazada', revisado_por=?, observacion_revision=? WHERE id=?").run(usuarioId, observacion, id);
  registrarAuditoria(db, { usuarioId, accion: 'solicitud_rechazada', entidad: 'solicitudes_escenario', entidadId: id, detalle: { observacion } });
  return obtenerSolicitud(db, id);
}

/** Aprobada → Finalizada; la reserva también queda Finalizada (libera el horario). */
export function finalizarSolicitud(db, id, usuarioId, encuesta = null) {
  const s = cargar(db, id);
  if (s.estado !== 'Aprobada') throw invalida('finalizar', s.estado);
  db.transaction(() => {
    db.prepare("UPDATE solicitudes_escenario SET estado='Finalizada', encuesta_satisfaccion=? WHERE id=?").run(encuesta, id);
    db.prepare("UPDATE reservas SET estado='Finalizada' WHERE solicitud_id=?").run(id);
  })();
  registrarAuditoria(db, { usuarioId, accion: 'solicitud_finalizada', entidad: 'solicitudes_escenario', entidadId: id });
  return obtenerSolicitud(db, id);
}
