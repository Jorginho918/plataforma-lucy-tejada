import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import { HttpError } from './errors.js';
import { router as authRouter } from './routes/auth.js';
import { router as usuariosRouter } from './routes/usuarios.js';
import { router as estudiantesRouter } from './routes/estudiantes.js';
import { router as educadoresRouter } from './routes/educadores.js';
import { router as programasRouter } from './routes/programas.js';
import { router as gruposRouter } from './routes/grupos.js';
import { router as matriculasRouter } from './routes/matriculas.js';
import { router as asistenciaRouter } from './routes/asistencia.js';
import { router as reportesRouter } from './routes/reportes.js';
import { router as dashboardRouter } from './routes/dashboard.js';
import { router as auditoriaRouter } from './routes/auditoria.js';
import { router as perfilRouter } from './routes/perfil.js';
import { router as escenariosRouter } from './routes/escenarios.js';
import { router as solicitudesEscenarioRouter } from './routes/solicitudes-escenario.js';
import { router as mantenimientoRouter, historialRouter } from './routes/mantenimiento.js';
import { router as evaluacionesRouter, indicadoresRouter } from './routes/evaluaciones.js';
import { router as miRouter } from './routes/mi.js';

const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** Construye la aplicación Express sobre una base de datos ya abierta. */
const uploadsPorDefecto = fileURLToPath(new URL('../uploads', import.meta.url));

export function createApp(db, { rutasExtra, uploadsDir } = {}) {
  const app = express();
  app.locals.db = db;
  app.locals.uploadsDir = uploadsDir ?? uploadsPorDefecto;
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // Las rutas de cada módulo se montan aquí.
  app.use('/api/auth', authRouter);
  app.use('/api/usuarios', usuariosRouter);
  app.use('/api/estudiantes', estudiantesRouter);
  app.use('/api/educadores', educadoresRouter);
  app.use('/api/programas', programasRouter);
  app.use('/api/grupos', gruposRouter);
  app.use('/api/grupos', asistenciaRouter);
  app.use('/api/matriculas', evaluacionesRouter); // antes que matriculasRouter (que es solo administrativo)
  app.use('/api/matriculas', matriculasRouter);
  app.use('/api/indicadores', indicadoresRouter);
  app.use('/api/reportes', reportesRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/auditoria', auditoriaRouter);
  app.use('/api/perfil', perfilRouter);
  app.use('/api/escenarios', escenariosRouter);
  app.use('/api/solicitudes-escenario', solicitudesEscenarioRouter);
  app.use('/api/mantenimientos', mantenimientoRouter);
  app.use('/api', historialRouter);
  app.use('/api/mi', miRouter);
  rutasExtra?.(app); // gancho para rutas solo de prueba

  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'NO_ENCONTRADO', 'Recurso no encontrado'));
  });

  // Producción local: sirve el frontend compilado si existe.
  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (_req, res) => res.sendFile(`${webDist}/index.html`));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'JSON_INVALIDO', message: 'El cuerpo de la solicitud no es JSON válido' } });
    }
    if (err?.name === 'MulterError') {
      const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera el tamaño máximo de 5 MB' : 'No se pudo procesar el archivo adjunto';
      return res.status(400).json({ error: { code: 'ARCHIVO_INVALIDO', message: mensaje } });
    }
    if (err instanceof ZodError) {
      const mensaje = err.issues.map((i) => `${i.path.join('.') || 'dato'}: ${i.message}`).join('; ');
      return res.status(400).json({ error: { code: 'VALIDACION', message: mensaje } });
    }
    console.error(err);
    res.status(500).json({ error: { code: 'ERROR_INTERNO', message: 'Error interno del servidor' } });
  });

  return app;
}
