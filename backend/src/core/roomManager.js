import { Room } from './Room.js';
import { getWorker } from './mediasoup.js';
import { mediasoupConfig } from '../config/mediasoupConfig.js';

const rooms = new Map();

export async function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    const worker = getWorker();
    const router = await worker.createRouter(mediasoupConfig.routerOptions);
    const room = new Room(roomId, router);
    rooms.set(roomId, room);
  }
  return rooms.get(roomId);
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}
