import { fileURLToPath } from 'node:url';
import { openDb } from './db/index.js';
import { createApp } from './app.js';

const dbPath = process.env.DB_PATH ?? fileURLToPath(new URL('../data/lucytejada.db', import.meta.url));
const port = Number(process.env.PORT ?? 3001);

const db = openDb(dbPath);
createApp(db).listen(port, () => {
  console.log(`API Lucy Tejada escuchando en http://localhost:${port}`);
});
