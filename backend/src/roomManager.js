import { Room } from './Room.js';
import { getWorker } from './mediasoup.js';

const rooms = new Map();

export async function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    const worker = getWorker();
    const router = await worker.createRouter({
      mediaCodecs: [
        {
          kind: 'video',
          mimeType: 'video/h264',
          clockRate: 90000,
          parameters: {
            'packetization-mode': 1,
            'profile-level-id': '42e01f',
            'level-asymmetry-allowed': 1,
          },
        },
        {
          kind: 'audio',
          mimeType: 'audio/opus',
          clockRate: 48000,
          channels: 2,
        }
      ]
    });
    const room = new Room(roomId, router);
    rooms.set(roomId, room);
  }
  return rooms.get(roomId);
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}
