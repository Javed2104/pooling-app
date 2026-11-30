import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.resolve(__dirname, '../.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port: 5432,
  persistent: true,
});

async function main() {
  try {
    await pg.initialise();
  } catch (err) {
    // Already initialised if directory exists
    if (!String(err?.message || err).includes('already')) {
      console.log('Init note:', err?.message || err);
    }
  }
  await pg.start();
  try {
    await pg.createDatabase('ridemate');
    console.log('Created database ridemate');
  } catch {
    console.log('Database ridemate already exists');
  }
  console.log('Embedded PostgreSQL is running on localhost:5432');

  const shutdown = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start embedded postgres:', err);
  process.exit(1);
});
