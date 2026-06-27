import 'dotenv/config';
import { startServer } from './server.js';
import { initMediasoup } from './core/mediasoup.js';
import { initDb } from './config/db.js';

async function main() {
  await initDb();
  await initMediasoup();
  const PORT = process.env.PORT || 4000;
  startServer(PORT);
}

main().catch(console.error);
