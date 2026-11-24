import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { openDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';
import { sembrar, USUARIOS_DEMO, CLAVE_DEMO } from '../src/db/seed.js';

const cuenta = (db, tabla) => db.prepare(`SELECT COUNT(*) n FROM ${tabla}`).get().n;

describe('seed académico', () => {
  it('crea programas, grupos, educadores, estudiantes, asistencia y evaluaciones', () => {
    const db = openDb(':memory:');
    sembrar(db);
    expect(cuenta(db, 'programas')).toBe(7);
    expect(cuenta(db, 'grupos')).toBeGreaterThanOrEqual(12);
    expect(cuenta(db, 'educadores')).toBe(6);
    expect(cuenta(db, 'estudiantes')).toBeGreaterThanOrEqual(40);
    expect(cuenta(db, 'indicadores')).toBe(4);
    expect(cuenta(db, 'asistencias')).toBeGreaterThan(100);
    expect(cuenta(db, 'evaluaciones')).toBeGreaterThan(40);
  });

  it('los programas son los del caso de estudio', () => {
    const db = openDb(':memory:');
    sembrar(db);
    const nombres = db.prepare('SELECT nombre FROM programas ORDER BY nombre').all().map((p) => p.nombre);
    expect(nombres).toEqual(
      ['Banda Músico Marcial', 'Coros', 'Cuerdas Pulsadas', 'Cuerdas Sinfónicas', 'Danza', 'Laboratorio de Artes Visuales', 'Teatro'].sort(),
    );
  });

  it('ningún grupo supera su cupo y al menos uno está lleno (para demostrar el rechazo)', () => {
    const db = openDb(':memory:');
    sembrar(db);
    const filas = db
      .prepare("SELECT g.cupo, (SELECT COUNT(*) FROM matriculas m WHERE m.grupo_id=g.id AND m.estado='Activa') ocupado FROM grupos g")
      .all();
    expect(filas.every((f) => f.ocupado <= f.cupo)).toBe(true);
    expect(filas.some((f) => f.ocupado === f.cupo)).toBe(true);
  });

  it('hay al menos un usuario por rol y todos los usuarios demo pueden iniciar sesión', async () => {
    const db = openDb(':memory:');
    sembrar(db);
    const app = createApp(db);
    const roles = new Set(db.prepare('SELECT DISTINCT rol FROM usuarios').all().map((r) => r.rol));
    for (const rol of ['admin', 'administrativo', 'educador', 'estudiante', 'solicitante_escenario', 'resp_escenarios', 'solicitante_mantenimiento', 'resp_mantenimiento']) {
      expect(roles.has(rol), rol).toBe(true);
    }
    for (const u of USUARIOS_DEMO) {
      const res = await request(app).post('/api/auth/login').send({ correo: u.correo, clave: CLAVE_DEMO });
      expect(res.status, u.correo).toBe(200);
      expect(res.body.usuario.rol).toBe(u.rol);
      expect(res.body.usuario.debeCambiarClave).toBe(false);
    }
  });

  it('es idempotente: sembrar dos veces no duplica datos', () => {
    const db = openDb(':memory:');
    sembrar(db);
    const antes = ['usuarios', 'estudiantes', 'grupos', 'matriculas', 'asistencias'].map((t) => cuenta(db, t));
    sembrar(db);
    const despues = ['usuarios', 'estudiantes', 'grupos', 'matriculas', 'asistencias'].map((t) => cuenta(db, t));
    expect(despues).toEqual(antes);
  });

  it('los datos sembrados son ficticios: correos del dominio .test', () => {
    const db = openDb(':memory:');
    sembrar(db);
    expect(db.prepare("SELECT COUNT(*) n FROM usuarios WHERE correo NOT LIKE '%.test'").get().n).toBe(0);
  });
});
