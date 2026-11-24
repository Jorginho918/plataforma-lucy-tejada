import { HttpError } from '../errors.js';
import { registrarAuditoria } from './auditoria.js';
import { obtenerSolicitud } from './solicitudes.js';

/**
 * ¿Hay una reserva aprobada que se superponga con [inicio, fin) en ese escenario?
 * Los periodos son semiabiertos: terminar justo cuando otro empieza NO es superposición.
 */
export function hayConflicto(db, escenarioId, inicio, fin, excluirReservaId = null) {
  return Boolean(
    db
      .prepare(
        `SELECT 1 FROM reservas
         WHERE escenario_id = ? AND estado = 'Aprobada' AND inicio < ? AND fin > ? AND (? IS NULL OR id <> ?)`,
      )
      .get(escenarioId, fin, inicio, excluirReservaId, excluirReservaId),
  );
}

const conflicto = () => new HttpError(409, 'SOLAPAMIENTO', 'El escenario ya tiene una reserva aprobada en ese horario');

/**
 * Aprueba una solicitud y crea su reserva (CAR-15, CAR-16).
 * Transacción inmediata: la verificación y el insert no admiten intercalado; además el trigger
 * `reservas_no_solapadas` de la base protege la misma regla como última defensa.
 */
export function aprobarSolicitud(db, solicitudId, usuarioId, observacion = null) {
  const operacion = db.transaction(() => {
    const s = db.prepare('SELECT * FROM solicitudes_escenario WHERE id = ?').get(solicitudId);
    if (!s) throw new HttpError(404, 'NO_ENCONTRADO', 'Solicitud no encontrada');
    if (!['Pendiente', 'En revisión'].includes(s.estado)) {
      throw new HttpError(409, 'TRANSICION_INVALIDA', `No se puede aprobar una solicitud en estado ${s.estado}`);
    }
    if (hayConflicto(db, s.escenario_id, s.inicio, s.fin)) throw conflicto();
    db.prepare("INSERT INTO reservas (solicitud_id, escenario_id, inicio, fin, estado) VALUES (?,?,?,?,'Aprobada')").run(s.id, s.escenario_id, s.inicio, s.fin);
    db.prepare("UPDATE solicitudes_escenario SET estado='Aprobada', revisado_por=?, observacion_revision=? WHERE id=?").run(usuarioId, observacion, s.id);
    registrarAuditoria(db, { usuarioId, accion: 'solicitud_aprobada', entidad: 'solicitudes_escenario', entidadId: s.id, detalle: { escenarioId: s.escenario_id, inicio: s.inicio, fin: s.fin } });
  });
  try {
    operacion.immediate();
  } catch (e) {
    if (/solapamiento/.test(e?.message ?? '')) throw conflicto();
    throw e;
  }
  return obtenerSolicitud(db, solicitudId);
}
