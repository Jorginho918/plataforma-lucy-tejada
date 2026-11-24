/** Registra una acción relevante (accesos, altas, cambios) para trazabilidad básica. */
export function registrarAuditoria(db, { usuarioId = null, accion, entidad = null, entidadId = null, detalle = null }) {
  const texto = detalle !== null && typeof detalle === 'object' ? JSON.stringify(detalle) : detalle;
  db.prepare('INSERT INTO auditoria (usuario_id, accion, entidad, entidad_id, detalle) VALUES (?,?,?,?,?)').run(
    usuarioId,
    accion,
    entidad,
    entidadId,
    texto,
  );
}
