import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { EventEmitter } from 'events';
import { mediasoupConfig } from '../config/mediasoupConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEBUG_MEDIA = process.env.DEBUG_MEDIA === '1';

export class Room extends EventEmitter {
  constructor(id, router) {
    super();
    this.id = id;
    this.router = router;
    this.hostId = null;
    this.currentMediaId = null;
    this.currentMediaTitle = null;
    this.transports = new Map();
    this.consumers = new Map();

    this.plainTransport = null;
    this.videoProducer = null;
    this.audioPlainTransport = null;
    this.audioProducer = null;
    this.gstProcess = null;
    this.isLooping = false;
    this.isPaused = false;
  }

  async createWebRtcTransport() {
    const transport = await this.router.createWebRtcTransport({
      ...mediasoupConfig.webRtcTransportOptions,
      listenIps: [{ 
        ip: process.env.LISTEN_IP || mediasoupConfig.webRtcTransportOptions.listenIps[0].ip, 
        announcedIp: process.env.ANNOUNCED_IP || mediasoupConfig.webRtcTransportOptions.listenIps[0].announcedIp
      }]
    });
    this.transports.set(transport.id, transport);
    return transport;
  }

  async connectTransport(transportId, dtlsParameters) {
    const transport = this.transports.get(transportId);
    if (transport) {
      await transport.connect({ dtlsParameters });
    } else {
      throw new Error('Transport not found');
    }
  }

  async createConsumer(transportId, producerId, rtpCapabilities) {
    const transport = this.transports.get(transportId);
    if (!transport) throw new Error('Transport not found');

    if (!this.router.canConsume({ producerId, rtpCapabilities })) {
      throw new Error('Cannot consume');
    }

    const consumer = await transport.consume({
      producerId,
      rtpCapabilities,
      paused: false,
    });

    this.consumers.set(consumer.id, consumer);
    return consumer;
  }

  cleanupMedia(isRestarting = false) {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }

    const oldProcess = this.gstProcess;
    this.gstProcess = null;
    if (oldProcess && !oldProcess.killed) {
      oldProcess.kill();
    }

    if (this.videoProducer) {
      this.videoProducer.close();
      this.videoProducer = null;
    }
    if (this.audioProducer) {
      this.audioProducer.close();
      this.audioProducer = null;
    }
    if (this.plainTransport) {
      this.plainTransport.close();
      this.plainTransport = null;
    }
    if (this.audioPlainTransport) {
      this.audioPlainTransport.close();
      this.audioPlainTransport = null;
    }

    if (!isRestarting) {
      this.isPaused = false;
      this.isLooping = false;
    }
  }

  async startMedia(videoPath) {
    this.cleanupMedia(true);

    this.plainTransport = await this.router.createPlainTransport({
      listenIp: { ip: process.env.LISTEN_IP || mediasoupConfig.webRtcTransportOptions.listenIps[0].ip },
      comedia: true,
      rtcpMux: false,
    });

    this.videoProducer = await this.plainTransport.produce({
      kind: 'video',
      rtpParameters: {
        codecs: [
          {
            mimeType: 'video/VP8',
            clockRate: 90000,
            payloadType: 96,
          }
        ],
        encodings: [{ ssrc: 1111 }],
      },
    });

    this.audioPlainTransport = await this.router.createPlainTransport({
      listenIp: { ip: process.env.LISTEN_IP || mediasoupConfig.webRtcTransportOptions.listenIps[0].ip },
      comedia: true,
      rtcpMux: false,
    });

    this.audioProducer = await this.audioPlainTransport.produce({
      kind: 'audio',
      rtpParameters: {
        codecs: [
          {
            mimeType: 'audio/opus',
            clockRate: 48000,
            channels: 2,
            payloadType: 111,
          }
        ],
        encodings: [{ ssrc: 2222 }],
      },
    });

    const ip = this.plainTransport.tuple.localIp;
    const rtpPort = this.plainTransport.tuple.localPort;
    const rtcpPort = this.plainTransport.rtcpTuple.localPort;
    const audioRtpPort = this.audioPlainTransport.tuple.localPort;

    const scriptName = process.env.LIVE_TRANSCODE === '1' ? 'gst-live-producer.py' : 'gst-producer.py';
    const scriptPath = path.resolve(__dirname, `../../scripts/${scriptName}`);
    const absoluteVideoPath = path.resolve(__dirname, '../../', videoPath);

    if (DEBUG_MEDIA) {
      console.log(`Starting media pipeline with ${scriptName}`);
    }

    const currentProcess = spawn('python3', [
      scriptPath,
      absoluteVideoPath,
      ip,
      rtpPort.toString(),
      rtcpPort.toString(),
      '96',
      audioRtpPort.toString(),
      '111'
    ]);

    this.gstProcess = currentProcess;
    let stderrTail = '';

    currentProcess.stdout.on('data', (data) => {
      const lines = data.toString().split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.event === 'progress') {
            this.emit('progress', msg);
          }
        } catch (e) {
          if (DEBUG_MEDIA) console.log(`gst stdout: ${line}`);
        }
      }
    });

    currentProcess.stderr.on('data', (data) => {
      stderrTail = `${stderrTail}${data}`.slice(-4000);
      if (DEBUG_MEDIA) console.error(`gst stderr: ${data}`);
    });

    currentProcess.on('close', (code, signal) => {
      if (this.gstProcess === currentProcess) {
        if ((code !== null && code !== 0) || signal) {
          console.error(
            `Media pipeline exited unexpectedly (${signal ? `signal ${signal}` : `code ${code}`})${
              stderrTail ? `: ${stderrTail.trim()}` : ''
            }`
          );
        }
        this.cleanupMedia();
        this.emit('ended');
      }
    });
  }

  pause() {
    this.isPaused = true;
    if (this.gstProcess && !this.gstProcess.killed) {
      this.gstProcess.stdin.write(JSON.stringify({ action: 'pause' }) + '\n');
    }
  }

  play() {
    this.isPaused = false;
    if (this.gstProcess && !this.gstProcess.killed) {
      this.gstProcess.stdin.write(JSON.stringify({ action: 'play' }) + '\n');
    }
  }

  seek(position) {
    if (this.gstProcess && !this.gstProcess.killed) {
      this.gstProcess.stdin.write(JSON.stringify({ action: 'seek', position }) + '\n');
    }
  }

  setLoop(loop) {
    this.isLooping = loop;
    if (this.gstProcess && !this.gstProcess.killed) {
      this.gstProcess.stdin.write(JSON.stringify({ action: 'loop', loop }) + '\n');
    }
  }
}
