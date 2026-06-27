const rooms = new Map();

function ensureRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Map());
  }
  return rooms.get(roomId);
}

export function addPresence(roomId, socketId, user) {
  const room = ensureRoom(roomId);
  room.set(socketId, user);
  return getMembers(roomId);
}

export function removePresence(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  room.delete(socketId);
  if (room.size === 0) rooms.delete(roomId);
  return getMembers(roomId);
}

export function getMembers(roomId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  const byUser = new Map();
  for (const user of room.values()) {
    if (user?.id) byUser.set(user.id, user);
  }
  return Array.from(byUser.values());
}

export function getMemberCount(roomId) {
  return getMembers(roomId).length;
}

export function isLive(roomId) {
  return getMemberCount(roomId) > 0;
}
