import { Server as SocketIOServer } from 'socket.io';
import { randomUUID } from 'crypto';
import { getOrCreateRoom, getRoom } from '../core/roomManager.js';
import { RoomModel } from '../models/Room.js';
import { Media } from '../models/Media.js';
import { addPresence, removePresence } from '../core/presence.js';
import { verifyToken, parseCookies } from '../utils/auth.js';
import { isValidRoomId, isValidUploadId, sanitizeText } from '../utils/validation.js';

const ALLOWED_REACTIONS = new Set(['love', 'haha', 'whoa', 'fire']);

function isHost(socket, room) {
  return Boolean(
    socket.user && room?.hostId && String(room.hostId) === String(socket.user.id)
  );
}

function producerIds(room) {
  const ids = [];
  if (room.videoProducer) ids.push(room.videoProducer.id);
  if (room.audioProducer) ids.push(room.audioProducer.id);
  return ids;
}

function roomState(room) {
  return {
    playing: !room.isPaused,
    looping: room.isLooping,
    currentMediaId: room.currentMediaId || null,
    title: room.currentMediaTitle || null,
  };
}

export function initSocket(server, corsOptions) {
  const io = new SocketIOServer(server, { cors: corsOptions });

  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    socket.user = verifyToken(cookies.auth_token);
    next();
  });

  io.on('connection', (socket) => {
    const requireHost = (room, callback) => {
      if (!isHost(socket, room)) {
        callback?.({ error: 'Only the host can control playback' });
        return false;
      }
      return true;
    };

    const broadcastPresence = (roomId, members) => {
      io.to(roomId).emit('presence', { members, count: members.length });
    };

    socket.on('joinRoom', async ({ roomId, name } = {}, callback) => {
      try {
        if (!isValidRoomId(roomId)) return callback?.({ error: 'Invalid room id' });

        let dbRoom = await RoomModel.findOne({ roomId });
        if (!dbRoom && socket.user) {
          dbRoom = await RoomModel.create({
            roomId,
            name: sanitizeText(name, 80) || 'Untitled room',
            creator: socket.user.id,
          });
        } else if (dbRoom && socket.user) {
          const uid = socket.user.id;
          const known =
            String(dbRoom.creator) === uid ||
            dbRoom.participants.some((p) => String(p) === uid);
          if (!known) {
            dbRoom.participants.push(uid);
            await dbRoom.save();
          }
        }

        const room = await getOrCreateRoom(roomId);
        room.hostId = dbRoom?.creator ? String(dbRoom.creator) : room.hostId || null;

        socket.join(roomId);
        socket.data.roomId = roomId;

        let members = [];
        if (socket.user) {
          members = addPresence(roomId, socket.id, socket.user);
          broadcastPresence(roomId, members);
        }

        callback?.({
          success: true,
          rtpCapabilities: room.router.rtpCapabilities,
          name: dbRoom?.name || 'Untitled room',
          hostId: room.hostId,
          isHost: isHost(socket, room),
          members,
          producerIds: producerIds(room),
          state: roomState(room),
        });
      } catch (err) {
        console.error('joinRoom error:', err);
        callback?.({ error: 'Failed to join room' });
      }
    });

    socket.on('createWebRtcTransport', async ({ roomId } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback?.({ error: 'Room not found' });
      try {
        const transport = await room.createWebRtcTransport();
        callback?.({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (error) {
        callback?.({ error: error.message });
      }
    });

    socket.on('connectWebRtcTransport', async ({ roomId, transportId, dtlsParameters } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback?.({ error: 'Room not found' });
      try {
        await room.connectTransport(transportId, dtlsParameters);
        callback?.({ success: true });
      } catch (error) {
        callback?.({ error: error.message });
      }
    });

    socket.on('consume', async ({ roomId, transportId, producerId, rtpCapabilities } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback?.({ error: 'Room not found' });
      try {
        const consumer = await room.createConsumer(transportId, producerId, rtpCapabilities);
        callback?.({
          id: consumer.id,
          producerId: consumer.producerId,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
        });
      } catch (error) {
        callback?.({ error: error.message });
      }
    });

    socket.on('playMedia', async ({ roomId, uploadId } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback?.({ error: 'Room not found' });
      if (!requireHost(room, callback)) return;
      if (!isValidUploadId(uploadId)) return callback?.({ error: 'Invalid media id' });

      try {
        const isLiveTranscode = process.env.LIVE_TRANSCODE === '1';
        const videoPath = isLiveTranscode ? `uploads/${uploadId}` : `uploads/${uploadId}.webm`;
        await room.startMedia(videoPath);
        room.currentMediaId = uploadId;
        const media = await Media.findOne({ uploadId }).lean();
        room.currentMediaTitle = media?.filename || null;

        await RoomModel.updateOne({ roomId }, { currentMediaId: uploadId });

        room.removeAllListeners('progress');
        room.on('progress', (msg) => io.to(roomId).emit('progress', msg));

        room.removeAllListeners('ended');
        room.on('ended', async () => {
          room.currentMediaId = null;
          room.currentMediaTitle = null;
          try {
            await RoomModel.updateOne({ roomId }, { currentMediaId: null });
          } catch (err) {
            console.error('Failed to clear ended media:', err);
          }
          io.to(roomId).emit('mediaEnded', { uploadId });
        });

        io.to(roomId).emit('mediaStarted', {
          uploadId,
          videoProducerId: room.videoProducer?.id,
          audioProducerId: room.audioProducer?.id,
          title: room.currentMediaTitle,
        });
        io.to(roomId).emit('chatMessage', {
          id: randomUUID(),
          system: true,
          text: `${socket.user.username} started the movie`,
          timestamp: Date.now(),
        });

        callback?.({ success: true });
      } catch (err) {
        console.error('playMedia error:', err);
        callback?.({ error: 'Failed to play media' });
      }
    });

    socket.on('stopMedia', async ({ roomId } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room || !requireHost(room, callback)) return;

      try {
        const uploadId = room.currentMediaId;
        room.cleanupMedia();
        room.currentMediaId = null;
        room.currentMediaTitle = null;

        await RoomModel.updateOne({ roomId }, { currentMediaId: null });

        io.to(roomId).emit('mediaEnded', { uploadId });
        io.to(roomId).emit('chatMessage', {
          id: randomUUID(),
          system: true,
          text: `${socket.user.username} stopped the movie`,
          timestamp: Date.now(),
        });

        callback?.({ success: true });
      } catch (err) {
        console.error('stopMedia error:', err);
        callback?.({ error: 'Failed to stop media' });
      }
    });

    socket.on('pauseMedia', ({ roomId } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room || !requireHost(room, callback)) return;
      room.pause();
      io.to(roomId).emit('mediaState', { state: 'paused' });
    });

    socket.on('playMediaState', ({ roomId } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room || !requireHost(room, callback)) return;
      room.play();
      io.to(roomId).emit('mediaState', { state: 'playing' });
    });

    socket.on('seekMedia', ({ roomId, position } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room || !requireHost(room, callback)) return;
      if (typeof position !== 'number' || position < 0) return;
      room.seek(position);
      io.to(roomId).emit('mediaState', { state: 'seeking', position });
    });

    socket.on('setLoop', ({ roomId, loop } = {}, callback) => {
      const room = getRoom(roomId);
      if (!room || !requireHost(room, callback)) return;
      room.setLoop(Boolean(loop));
      io.to(roomId).emit('mediaState', { state: 'loop', loop: Boolean(loop) });
    });

    socket.on('chatMessage', ({ roomId, message } = {}) => {
      if (!socket.user || !isValidRoomId(roomId) || !socket.rooms.has(roomId)) return;
      const text = sanitizeText(message, 500);
      if (!text) return;
      io.to(roomId).emit('chatMessage', {
        id: randomUUID(),
        text,
        user: socket.user,
        timestamp: Date.now(),
      });
    });

    socket.on('sendReaction', ({ roomId, reaction } = {}) => {
      if (!socket.user || !isValidRoomId(roomId) || !socket.rooms.has(roomId)) return;
      if (!ALLOWED_REACTIONS.has(reaction)) return;
      io.to(roomId).emit('roomReaction', {
        id: randomUUID(),
        reaction,
        user: socket.user,
        timestamp: Date.now(),
      });
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      if (roomId && socket.user) {
        const members = removePresence(roomId, socket.id);
        broadcastPresence(roomId, members);
      }
    });
  });

  return io;
}
