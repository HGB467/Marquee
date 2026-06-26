import 'dotenv/config';
import { startServer } from './server.js';
import { initMediasoup } from './mediasoup.js';

async function main() {
  await initMediasoup();
  const PORT = process.env.PORT || 4000;
  startServer(PORT);
}

main().catch(console.error);
