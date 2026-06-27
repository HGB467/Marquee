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
    });
    const room = new Room(roomId, router);
    rooms.set(roomId, room);
  }
  return rooms.get(roomId);
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}
