import * as mediasoup from 'mediasoup';

let worker;

export async function initMediasoup() {
  worker = await mediasoup.createWorker({
    logLevel: 'warn',
    rtcMinPort: 10000,
    rtcMaxPort: 10100,
  });
  
  worker.on('died', () => {
    console.error('mediasoup worker died');
    process.exit(1);
  });
  
  return worker;
}

export function getWorker() {
  return worker;
}
