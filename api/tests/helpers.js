import { openDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

/** App de pruebas con base en memoria. */
export function makeTestApp() {
  const db = openDb(':memory:');
  const app = createApp(db);
  return { app, db };
}
