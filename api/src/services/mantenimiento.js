import { HttpError } from '../errors.js';
import { registrarAuditoria } from './auditoria.js';

/** Flujo de estados de una solicitud de mantenimiento. */
export const TRANSICIONES = {
  Pendiente: ['En revisión'],
  'En revisión': ['Asignada/Remitida'],
  'Asignada/Remitida': ['En proceso'],
  'En proceso': ['Finalizada'],
  Finalizada: [],
};
// Estados que se pueden pedir directamente; 'Asignada/Remitida' solo se alcanza asignando o remitiendo.
const ESTADOS_DIRECTOS = ['En revisión', 'En proceso', 'Finalizada'];

const SELECT = `
  SELECT m.*, e.nombre AS escenario_nombre, b.nombre AS bien_nombre,
         us.nombre AS solicitante_nombre, ur.nombre AS responsable_nombre
  FROM mantenimientos m
  LEFT JOIN escenarios e ON e.id = m.escenario_id
  LEFT JOIN bienes b ON b.id = m.bien_id
  JOIN usuarios us ON us.id = m.solicitante_id
  LEFT JOIN usuarios ur ON ur.id = m.responsable_id`;

const evento = (f) => ({
  id: f.id,
  fecha: f.fecha,
  estado: f.estado,
  descripcion: f.descripcion,
  evidencia: f.evidencia,
  usuarioId: f.usuario_id,
  usuarioNombre: f.usuario_nombre,
});

function eventosDe(db, id) {
  return db
    .prepare(
      `SELECT ev.*, u.nombre AS usuario_nombre FROM mantenimiento_eventos ev
       LEFT JOIN usuarios u ON u.id = ev.usuario_id WHERE ev.mantenimiento_id = ? ORDER BY ev.id`,
    )
    .all(id)
    .map(evento);
}

const publico = (f) => ({
  id: f.id,
  escenarioId: f.escenario_id,
  escenarioNombre: f.escenario_nombre,
  bienId: f.bien_id,
  bienNombre: f.bien_nombre,
  solicitanteId: f.solicitante_id,
  solicitanteNombre: f.solicitante_nombre,
  tipo: f.tipo,
  descripcion: f.descripcion,
  estado: f.estado,
  responsableId: f.responsable_id,
  responsableNombre: f.responsable_nombre,
  remitidoA: f.remitido_a,
  creadoEn: f.creado_en,
  modificadoEn: f.modificado_en,
});

/** Devuelve la solicitud con su historial de eventos (o null). */
export function obtenerMantenimiento(db, id, { eventos = true } = {}) {
  const f = db.prepare(`${SELECT} WHERE m.id = ?`).get(id);
  if (!f) return null;
  return eventos ? { ...publico(f), eventos: eventosDe(db, id) } : publico(f);
}

export function listarMantenimientos(db, { solicitanteId, estado, tipo, escenarioId, bienId, conEventos = false } = {}) {
  const donde = [];
  const params = [];
  if (solicitanteId) { donde.push('m.solicitante_id = ?'); params.push(solicitanteId); }
  if (estado) { donde.push('m.estado = ?'); params.push(estado); }
  if (tipo) { donde.push('m.tipo = ?'); params.push(tipo); }
  if (escenarioId) { donde.push('m.escenario_id = ?'); params.push(escenarioId); }
  if (bienId) { donde.push('m.bien_id = ?'); params.push(bienId); }
  const sql = `${SELECT} ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''} ORDER BY m.id DESC`;
  return db.prepare(sql).all(...params).map((f) => (conEventos ? { ...publico(f), eventos: eventosDe(db, f.id) } : publico(f)));
}

function cargar(db, id) {
  const m = db.prepare('SELECT * FROM mantenimientos WHERE id = ?').get(id);
  if (!m) throw new HttpError(404, 'NO_ENCONTRADO', 'Solicitud de mantenimiento no encontrada');
  return m;
}

const agregarEvento = (db, id, estado, usuarioId, { descripcion = null, evidencia = null } = {}) =>
  db.prepare('INSERT INTO mantenimiento_eventos (mantenimiento_id, estado, descripcion, evidencia, usuario_id) VALUES (?,?,?,?,?)').run(id, estado, descripcion, evidencia, usuarioId);

const tocar = (db, id) => db.prepare("UPDATE mantenimientos SET modificado_en = datetime('now','localtime') WHERE id = ?").run(id);

/** Registra una solicitud (CAR-19) y deja el primer evento del historial. */
export function crearMantenimiento(db, { escenarioId, bienId, descripcion, tipo }, usuarioId) {
  if (!escenarioId && !bienId) throw new HttpError(400, 'SIN_OBJETO', 'Indica el escenario o el bien que requiere mantenimiento');
  if (escenarioId && !db.prepare('SELECT 1 FROM escenarios WHERE id = ?').get(escenarioId)) {
    throw new HttpError(404, 'ESCENARIO_NO_ENCONTRADO', 'El escenario no existe');
  }
  if (bienId && !db.prepare('SELECT 1 FROM bienes WHERE id = ?').get(bienId)) {
    throw new HttpError(404, 'BIEN_NO_ENCONTRADO', 'El bien cultural no existe');
  }
  const id = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO mantenimientos (escenario_id, bien_id, solicitante_id, tipo, descripcion) VALUES (?,?,?,?,?)')
      .run(escenarioId ?? null, bienId ?? null, usuarioId, tipo ?? null, descripcion);
    agregarEvento(db, Number(info.lastInsertRowid), 'Pendiente', usuarioId, { descripcion });
    return Number(info.lastInsertRowid);
  })();
  registrarAuditoria(db, { usuarioId, accion: 'mantenimiento_creado', entidad: 'mantenimientos', entidadId: id });
  return obtenerMantenimiento(db, id);
}

/** Clasifica la solicitud como preventiva o correctiva (CAR-20). */
export function clasificarMantenimiento(db, id, tipo, usuarioId) {
  const m = cargar(db, id);
  if (m.estado === 'Finalizada') throw new HttpError(409, 'TRANSICION_INVALIDA', 'La solicitud ya está finalizada');
  db.prepare('UPDATE mantenimientos SET tipo = ? WHERE id = ?').run(tipo, id);
  tocar(db, id);
  registrarAuditoria(db, { usuarioId, accion: 'mantenimiento_clasificado', entidad: 'mantenimientos', entidadId: id, detalle: { tipo } });
  return obtenerMantenimiento(db, id);
}

function exigirListaParaAtender(m) {
  if (m.estado !== 'En revisión') throw new HttpError(409, 'TRANSICION_INVALIDA', `Solo se asigna o remite una solicitud En revisión (estado actual: ${m.estado})`);
  if (!m.tipo) throw new HttpError(409, 'SIN_CLASIFICAR', 'Clasifica la solicitud como preventiva o correctiva antes de asignarla o remitirla');
}

/** En revisión → Asignada/Remitida, asignando a un responsable de mantenimiento (CAR-21). */
export function asignarMantenimiento(db, id, responsableId, usuarioId) {
  const m = cargar(db, id);
  exigirListaParaAtender(m);
  const r = db.prepare("SELECT id, nombre FROM usuarios WHERE id = ? AND rol = 'resp_mantenimiento' AND activo = 1").get(responsableId);
  if (!r) throw new HttpError(400, 'RESPONSABLE_INVALIDO', 'El responsable indicado no existe o no es un responsable de mantenimiento activo');
  db.transaction(() => {
    db.prepare("UPDATE mantenimientos SET estado='Asignada/Remitida', responsable_id=?, remitido_a=NULL WHERE id=?").run(r.id, id);
    agregarEvento(db, id, 'Asignada/Remitida', usuarioId, { descripcion: `Asignada a ${r.nombre}` });
    tocar(db, id);
  })();
  registrarAuditoria(db, { usuarioId, accion: 'mantenimiento_asignado', entidad: 'mantenimientos', entidadId: id, detalle: { responsableId } });
  return obtenerMantenimiento(db, id);
}

/** En revisión → Asignada/Remitida registrando que se remitió a otra dependencia; no hay integración (CAR-21). */
export function remitirMantenimiento(db, id, remitidoA, usuarioId) {
  const m = cargar(db, id);
  exigirListaParaAtender(m);
  db.transaction(() => {
    db.prepare("UPDATE mantenimientos SET estado='Asignada/Remitida', remitido_a=?, responsable_id=NULL WHERE id=?").run(remitidoA, id);
    agregarEvento(db, id, 'Asignada/Remitida', usuarioId, { descripcion: `Remitida a ${remitidoA}` });
    tocar(db, id);
  })();
  registrarAuditoria(db, { usuarioId, accion: 'mantenimiento_remitido', entidad: 'mantenimientos', entidadId: id, detalle: { remitidoA } });
  return obtenerMantenimiento(db, id);
}

/** Avanza el estado (CAR-22). Finalizar exige descripción del trabajo; la evidencia es opcional (CAR-23). */
export function cambiarEstado(db, id, nuevoEstado, usuarioId, { descripcion, evidencia } = {}) {
  if (!ESTADOS_DIRECTOS.includes(nuevoEstado)) {
    throw new HttpError(400, 'ESTADO_NO_PERMITIDO', "Estado no permitido (para 'Asignada/Remitida' usa asignar o remitir)");
  }
  const m = cargar(db, id);
  if (!TRANSICIONES[m.estado].includes(nuevoEstado)) {
    throw new HttpError(409, 'TRANSICION_INVALIDA', `No se puede pasar de ${m.estado} a ${nuevoEstado}`);
  }
  const texto = descripcion?.trim() || null;
  if (nuevoEstado === 'Finalizada' && !texto) {
    throw new HttpError(400, 'DESCRIPCION_REQUERIDA', 'Describe el trabajo realizado para finalizar la solicitud');
  }
  db.transaction(() => {
    db.prepare('UPDATE mantenimientos SET estado = ? WHERE id = ?').run(nuevoEstado, id);
    agregarEvento(db, id, nuevoEstado, usuarioId, { descripcion: texto, evidencia: evidencia ?? null });
    tocar(db, id);
  })();
  registrarAuditoria(db, { usuarioId, accion: 'mantenimiento_estado', entidad: 'mantenimientos', entidadId: id, detalle: { de: m.estado, a: nuevoEstado } });
  return obtenerMantenimiento(db, id);
}
