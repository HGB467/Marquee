import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { EventEmitter } from 'events';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class Room extends EventEmitter {
  constructor(id, router) {
    super();
    this.id = id;
    this.router = router;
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
      listenIps: [{ ip: '127.0.0.1', announcedIp: null }],
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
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
      listenIp: { ip: '127.0.0.1' },
      comedia: true,
      rtcpMux: false,
    });

    this.videoProducer = await this.plainTransport.produce({
      kind: 'video',
      rtpParameters: {
        codecs: [
          {
            mimeType: 'video/h264',
            clockRate: 90000,
            payloadType: 96,
            parameters: {
              'packetization-mode': 1,
              'profile-level-id': '42e01f',
              'level-asymmetry-allowed': 1,
            },
          }
        ],
        encodings: [{ ssrc: 1111 }],
      },
    });

    this.audioPlainTransport = await this.router.createPlainTransport({
      listenIp: { ip: '127.0.0.1' },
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

    const scriptPath = path.resolve(__dirname, '../scripts/gst-producer.py');
    const absoluteVideoPath = path.resolve(__dirname, '../', videoPath);

    console.log(`Spawning GST python script: python3 ${scriptPath} ${absoluteVideoPath} ${ip} RTP:${rtpPort} AudioRTP:${audioRtpPort}`);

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
          console.log(`gst stdout: ${line}`);
        }
      }
    });

    currentProcess.stderr.on('data', (data) => console.error(`gst stderr: ${data}`));
    currentProcess.on('close', (code) => {
      console.log(`gst process exited with code ${code}`);
      if (this.gstProcess === currentProcess) {
        this.cleanupMedia();
        this.emit('ended');
      }
    });

    this.statsInterval = setInterval(async () => {
      try {
        if (this.videoProducer && !this.videoProducer.closed && this.plainTransport && !this.plainTransport.closed) {
          const stats = await this.videoProducer.getStats();
          if (stats && stats.length > 0) {
            console.log(`Producer stats: ${stats[0].packetCount} packets, ${stats[0].byteCount} bytes`);
          }
        }
      } catch (e) {}
    }, 2000);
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
