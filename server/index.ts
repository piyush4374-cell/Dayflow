import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlannerApp } from './app';
import { PlannerDatabase } from './db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dbPath = process.env.DAYFLOW_DB_PATH ?? path.join(rootDir, 'data', 'dayflow.db');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT ?? 3001);

const db = new PlannerDatabase(dbPath);
const app = createPlannerApp(db, distDir);

const server = app.listen(port, () => {
  console.log(`DAYFLOW server listening on http://localhost:${port} (db: ${dbPath})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
