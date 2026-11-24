import { ahoraLocal } from '../../validators.js';

// Fechas relativas a hoy para que la demostración no quede vencida.
function dia(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return ahoraLocal(d).slice(0, 10);
}
const enDia = (dias, hhmm) => `${dia(dias)}T${hhmm}`;
const marca = (dias, hhmmss = '09:00:00') => `${dia(dias)} ${hhmmss}`;

const ESCENARIOS = [
  ['Auditorio Lucy Tejada', 'auditorio', 450, 'Auditorio principal con escenario, camerinos y cabina técnica.', 'Según Acuerdo de Tarifas vigente'],
  ['Teatro Municipal Santiago Londoño', 'teatro', 600, 'Teatro a la italiana para artes escénicas y conciertos.', 'Según Acuerdo de Tarifas vigente'],
  ['Salón de la Ciudadanía', 'salón', 120, 'Salón para reuniones, talleres y eventos institucionales.', 'Tarifa institucional'],
  ['Expo-rampa', 'espacio de exposición', 200, 'Rampa de exposición para muestras de artes visuales.', 'Según Acuerdo de Tarifas vigente'],
  ['Salón de Eventos 1', 'salón', 60, 'Salón para eventos pequeños y ensayos.', 'Tarifa institucional'],
  ['Salón de Eventos 2', 'salón', 40, 'Salón para reuniones y capacitaciones.', 'Tarifa institucional'],
];

// Bienes y tareas preventivas tomadas del manual de procedimientos de la Secretaría de Cultura.
const BIENES = [
  ['Ascensor del Lucy Tejada', 'Auditorio Lucy Tejada'],
  ['Planta eléctrica', 'Auditorio Lucy Tejada'],
  ['Motobomba', 'Auditorio Lucy Tejada'],
  ['Sistema de alarma contra incendios', 'Auditorio Lucy Tejada'],
  ['Sillería del auditorio', 'Auditorio Lucy Tejada'],
  ['Luminarias del Teatro Municipal', 'Teatro Municipal Santiago Londoño'],
];

// pasos: [estado, díasDesdeHoy, detalle?]; el último paso es el estado actual.
const MANTENIMIENTOS = [
  {
    bien: 'Ascensor del Lucy Tejada', tipo: 'preventivo', descripcion: 'Revisión mensual del ascensor del Lucy Tejada',
    pasos: [['Pendiente', -30], ['En revisión', -29], ['Asignada/Remitida', -28, 'asignar'], ['En proceso', -20], ['Finalizada', -19, 'Revisión y lubricación completadas; ascensor operando con normalidad.']],
    evidencia: 'Registro fotográfico en la carpeta compartida del área',
  },
  {
    bien: 'Planta eléctrica', tipo: 'preventivo', descripcion: 'Mantenimiento preventivo de la planta eléctrica',
    pasos: [['Pendiente', -6], ['En revisión', -5], ['Asignada/Remitida', -4, 'asignar'], ['En proceso', -1]],
  },
  { bien: 'Motobomba', tipo: 'preventivo', descripcion: 'Revisión periódica de la motobomba', pasos: [['Pendiente', -1]] },
  {
    bien: 'Luminarias del Teatro Municipal', tipo: 'correctivo', descripcion: 'Reposición de luminarias dañadas en el Teatro Municipal',
    pasos: [['Pendiente', -10], ['En revisión', -9], ['Asignada/Remitida', -8, 'remitir']], remitidoA: 'Secretaría de Infraestructura - Alcaldía de Pereira',
  },
  {
    bien: 'Sistema de alarma contra incendios', tipo: 'preventivo', descripcion: 'Verificación de la alarma contra incendios',
    pasos: [['Pendiente', -3], ['En revisión', -2]],
  },
  { bien: 'Sillería del auditorio', tipo: 'correctivo', descripcion: 'Ajuste de sillería en las filas 5 a 8 del auditorio', pasos: [['Pendiente', 0]] },
  {
    escenario: 'Salón de la Ciudadanía', tipo: 'preventivo', descripcion: 'Revisión de baños y luminarias del Salón de la Ciudadanía',
    pasos: [['Pendiente', -15], ['En revisión', -14], ['Asignada/Remitida', -13, 'asignar'], ['En proceso', -12], ['Finalizada', -11, 'Baños revisados y luminarias reemplazadas.']],
    evidencia: 'Registro fotográfico en la carpeta compartida del área',
  },
];

/** Escenarios, solicitudes, reservas, bienes y mantenimientos de demostración. */
export function sembrarEscenarios(db, { solicitanteId, solicitanteMantId, respEscId, respMantId }) {
  const idEscenario = {};
  ESCENARIOS.forEach(([nombre, tipo, capacidad, descripcion, tarifa]) => {
    idEscenario[nombre] = Number(
      db.prepare('INSERT INTO escenarios (nombre, tipo, capacidad, descripcion, tarifa_referencia) VALUES (?,?,?,?,?)').run(nombre, tipo, capacidad, descripcion, tarifa).lastInsertRowid,
    );
  });

  // Solicitudes de alquiler en distintos estados (la fila 2 entra en conflicto con la reserva aprobada de la 1).
  const insSol = db.prepare(
    `INSERT INTO solicitudes_escenario (escenario_id, solicitante_id, inicio, fin, motivo, estado, referencia_soporte, observacion_revision, revisado_por, encuesta_satisfaccion, creado_en)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  );
  const insRes = db.prepare('INSERT INTO reservas (solicitud_id, escenario_id, inicio, fin, estado) VALUES (?,?,?,?,?)');
  const solicitud = (escenario, ini, fin, motivo, estado, extra = {}) => {
    const id = Number(
      insSol.run(
        idEscenario[escenario], solicitanteId, ini, fin, motivo, estado, extra.soporte ?? null, extra.observacion ?? null,
        ['Pendiente'].includes(estado) ? null : respEscId, extra.encuesta ?? null, extra.creado ?? marca(-2),
      ).lastInsertRowid,
    );
    if (extra.reserva) insRes.run(id, idEscenario[escenario], ini, fin, extra.reserva);
    return id;
  };
  solicitud('Auditorio Lucy Tejada', enDia(3, '18:00'), enDia(3, '21:00'), 'Concierto de la Banda Sinfónica', 'Aprobada', { reserva: 'Aprobada', soporte: 'Oficio radicado 2026-0451', observacion: 'Documentos completos.' });
  solicitud('Auditorio Lucy Tejada', enDia(3, '19:00'), enDia(3, '22:00'), 'Ensayo general de obra de teatro', 'Pendiente');
  solicitud('Teatro Municipal Santiago Londoño', enDia(5, '15:00'), enDia(5, '18:00'), 'Función de teatro infantil', 'Pendiente', { soporte: 'Correo del colegio San José' });
  solicitud('Salón de la Ciudadanía', enDia(7, '09:00'), enDia(7, '12:00'), 'Taller comunitario de memoria', 'En revisión');
  solicitud('Expo-rampa', enDia(4, '10:00'), enDia(4, '14:00'), 'Feria de artesanías', 'Rechazada', { observacion: 'Falta el oficio de solicitud radicado.' });
  solicitud('Salón de Eventos 1', enDia(-10, '14:00'), enDia(-10, '17:00'), 'Reunión de padres de familia', 'Finalizada', {
    reserva: 'Finalizada', encuesta: 'Excelente atención y espacio en buen estado.', observacion: 'Aprobada sin novedades.', creado: marca(-20),
  });

  // Bienes culturales y solicitudes de mantenimiento con su historial.
  const idBien = {};
  BIENES.forEach(([nombre, escenario]) => {
    idBien[nombre] = Number(db.prepare('INSERT INTO bienes (nombre, escenario_id) VALUES (?,?)').run(nombre, idEscenario[escenario]).lastInsertRowid);
  });
  const insMant = db.prepare(
    'INSERT INTO mantenimientos (escenario_id, bien_id, solicitante_id, tipo, descripcion, estado, responsable_id, remitido_a, creado_en, modificado_en) VALUES (?,?,?,?,?,?,?,?,?,?)',
  );
  const insEv = db.prepare('INSERT INTO mantenimiento_eventos (mantenimiento_id, fecha, estado, descripcion, evidencia, usuario_id) VALUES (?,?,?,?,?,?)');
  MANTENIMIENTOS.forEach((m) => {
    const bienEscenario = m.bien ? BIENES.find((b) => b[0] === m.bien)[1] : m.escenario;
    const ultimo = m.pasos[m.pasos.length - 1];
    const asignado = m.pasos.some((p) => p[2] === 'asignar');
    const id = Number(
      insMant.run(
        idEscenario[bienEscenario], m.bien ? idBien[m.bien] : null, solicitanteMantId, m.tipo, m.descripcion, ultimo[0],
        asignado ? respMantId : null, m.pasos.some((p) => p[2] === 'remitir') ? m.remitidoA : null, marca(m.pasos[0][1]), marca(ultimo[1]),
      ).lastInsertRowid,
    );
    m.pasos.forEach(([estado, dias, detalle]) => {
      const descripcion =
        estado === 'Pendiente' ? m.descripcion
        : estado === 'En revisión' ? 'Solicitud revisada y clasificada por el responsable.'
        : estado === 'Asignada/Remitida' ? (detalle === 'remitir' ? `Remitida a ${m.remitidoA}` : 'Asignada al responsable de mantenimiento')
        : estado === 'En proceso' ? 'Trabajo iniciado.'
        : detalle;
      insEv.run(id, marca(dias), estado, descripcion, estado === 'Finalizada' ? m.evidencia ?? null : null, estado === 'Pendiente' ? solicitanteMantId : respMantId);
    });
  });
}
