import os from 'os';

export const mediasoupConfig = {
  numWorkers: os.cpus().length,
  workerSettings: {
    logLevel: 'warn',
    rtcMinPort: 10000,
    rtcMaxPort: 10500, // Wide range shared by all workers
  },
  routerOptions: {
    mediaCodecs: [
      {
        kind: 'video',
        mimeType: 'video/VP8',
        clockRate: 90000,
      },
      {
        kind: 'audio',
        mimeType: 'audio/opus',
        clockRate: 48000,
        channels: 2,
      }
    ]
  },
  webRtcTransportOptions: {
    // These will be overridden dynamically by env vars in Room.js, but serve as defaults
    listenIps: [
      {
        ip: process.env.LISTEN_IP || '127.0.0.1',
        announcedIp: process.env.ANNOUNCED_IP || null,
      }
    ],
    enableUdp: true,
    enableTcp: true,
    preferUdp: true,
  }
};
