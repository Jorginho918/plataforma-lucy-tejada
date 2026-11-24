import bcrypt from 'bcryptjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openDb } from './index.js';
import { sembrarAcademico } from './seed-data/academico.js';
import { sembrarEscenarios } from './seed-data/escenarios.js';

export const CLAVE_DEMO = 'Lucy2026!';

/** Usuarios de demostración, uno por rol (los de educador y estudiante salen del seed académico). */
export const USUARIOS_DEMO = [
  { rol: 'admin', correo: 'admin@lucytejada.test', nombre: 'Administrador del Sistema' },
  { rol: 'administrativo', correo: 'administrativo@lucytejada.test', nombre: 'Gloria Patricia Mejía' },
  { rol: 'educador', correo: 'educador@lucytejada.test', nombre: 'Carlos Andrés Ríos' },
  { rol: 'estudiante', correo: 'estudiante@lucytejada.test', nombre: 'Valentina Gómez Rodríguez' },
  { rol: 'solicitante_escenario', correo: 'solicitante@lucytejada.test', nombre: 'Marta Lucía Ospina' },
  { rol: 'resp_escenarios', correo: 'resp.escenarios@lucytejada.test', nombre: 'Jorge Iván Castaño' },
  { rol: 'solicitante_mantenimiento', correo: 'sol.mantenimiento@lucytejada.test', nombre: 'Paola Andrea Gil' },
  { rol: 'resp_mantenimiento', correo: 'resp.mantenimiento@lucytejada.test', nombre: 'Ramiro Echeverri' },
];

// Orden seguro respecto a las claves foráneas.
const TABLAS = [
  'mantenimiento_eventos', 'mantenimientos', 'bienes', 'reservas', 'solicitudes_escenario', 'escenarios',
  'evaluaciones', 'asistencias', 'matriculas', 'indicadores', 'grupos', 'programas',
  'estudiantes', 'educadores', 'auditoria', 'usuarios',
];

function limpiar(db) {
  TABLAS.forEach((t) => db.prepare(`DELETE FROM ${t}`).run());
  db.prepare('DELETE FROM sqlite_sequence').run();
}

/** Reconstruye los datos de demostración. Idempotente: borra y vuelve a crear. */
export function sembrar(db) {
  const hash = bcrypt.hashSync(CLAVE_DEMO, process.env.NODE_ENV === 'test' ? 4 : 10);
  db.transaction(() => {
    limpiar(db);
    sembrarAcademico(db, { hash });
    const insertar = db.prepare('INSERT INTO usuarios (nombre,correo,clave_hash,rol,debe_cambiar_clave) VALUES (?,?,?,?,0)');
    USUARIOS_DEMO.filter((u) => !['educador', 'estudiante'].includes(u.rol)).forEach((u) => insertar.run(u.nombre, u.correo, hash, u.rol));
    const idDe = (rol) => db.prepare('SELECT id FROM usuarios WHERE rol = ? ORDER BY id LIMIT 1').get(rol).id;
    sembrarEscenarios(db, {
      solicitanteId: idDe('solicitante_escenario'),
      solicitanteMantId: idDe('solicitante_mantenimiento'),
      respEscId: idDe('resp_escenarios'),
      respMantId: idDe('resp_mantenimiento'),
    });
  })();
}

// Ejecución directa: `npm run seed`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ruta = process.env.DB_PATH ?? fileURLToPath(new URL('../../data/lucytejada.db', import.meta.url));
  const db = openDb(ruta);
  sembrar(db);
  console.log(`Datos de demostración creados en ${ruta}`);
  console.log(`Contraseña de todos los usuarios demo: ${CLAVE_DEMO}`);
  USUARIOS_DEMO.forEach((u) => console.log(`  ${u.rol.padEnd(26)} ${u.correo}`));
}
