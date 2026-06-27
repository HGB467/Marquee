import * as mediasoup from 'mediasoup';
import { mediasoupConfig } from '../config/mediasoupConfig.js';

const workers = [];
let nextWorkerIdx = 0;

export async function initMediasoup() {
  const numWorkers = mediasoupConfig.numWorkers;
  console.log(`Starting ${numWorkers} mediasoup workers...`);
  
  for (let i = 0; i < numWorkers; i++) {
    try {
      const worker = await mediasoup.createWorker(mediasoupConfig.workerSettings);

      worker.on('died', () => {
        console.error(`Mediasoup worker ${worker.pid} died, exiting in 2 seconds... [pid:${worker.pid}]`);
        setTimeout(() => process.exit(1), 2000);
      });

      workers.push(worker);
    } catch (err) {
      console.error('Failed to create mediasoup worker:', err);
      throw err;
    }
  }
}

export function getWorker() {
  if (workers.length === 0) {
    throw new Error('No Mediasoup workers available');
  }
  const worker = workers[nextWorkerIdx];
  nextWorkerIdx = (nextWorkerIdx + 1) % workers.length;
  return worker;
}
