import { Server as SocketIOServer } from 'socket.io';
import { getOrCreateRoom, getRoom } from './roomManager.js';

export function initSocket(server) {
  const io = new SocketIOServer(server, { cors: { origin: '*' } });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('createRoom', async ({ roomId }, callback) => {
      try {
        const room = await getOrCreateRoom(roomId);
        socket.join(roomId);
        callback({ success: true, rtpCapabilities: room.router.rtpCapabilities });
      } catch (err) {
        callback({ error: err.message });
      }
    });

    socket.on('joinRoom', async ({ roomId }, callback) => {
      const room = getRoom(roomId);
      if (!room) {
        return callback({ error: 'Room not found' });
      }
      socket.join(roomId);
      callback({ 
        success: true, 
        rtpCapabilities: room.router.rtpCapabilities 
      });
    });

    socket.on('createWebRtcTransport', async ({ roomId }, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback({ error: 'Room not found' });
      
      try {
        const transport = await room.createWebRtcTransport();
        callback({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (error) {
        callback({ error: error.message });
      }
    });

    socket.on('connectWebRtcTransport', async ({ roomId, transportId, dtlsParameters }, callback) => {
      const room = getRoom(roomId);
      try {
        await room.connectTransport(transportId, dtlsParameters);
        callback({ success: true });
      } catch (error) {
        callback({ error: error.message });
      }
    });

    socket.on('consume', async ({ roomId, transportId, producerId, rtpCapabilities }, callback) => {
      const room = getRoom(roomId);
      try {
        const consumer = await room.createConsumer(transportId, producerId, rtpCapabilities);
        callback({
          id: consumer.id,
          producerId: consumer.producerId,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
        });
      } catch (error) {
        callback({ error: error.message });
      }
    });
    
    socket.on('playMedia', async ({ roomId, uploadId }, callback) => {
      const room = getRoom(roomId);
      try {
        const videoPath = `uploads/${uploadId}.webm`;
        await room.startMedia(videoPath);
        
        room.removeAllListeners('progress');
        room.on('progress', (msg) => {
          io.to(roomId).emit('progress', msg);
        });

        room.removeAllListeners('ended');
        room.on('ended', () => {
          io.to(roomId).emit('mediaEnded');
        });
        io.to(roomId).emit('mediaStarted', { 
          videoProducerId: room.videoProducer?.id,
          audioProducerId: room.audioProducer?.id
        });
        callback({ 
          success: true, 
          videoProducerId: room.videoProducer?.id,
          audioProducerId: room.audioProducer?.id
        });
      } catch (err) {
        callback({ error: err.message });
      }
    });

    socket.on('pauseMedia', ({ roomId }) => {
      const room = getRoom(roomId);
      if (room) {
        room.pause();
        io.to(roomId).emit('mediaState', { state: 'paused' });
      }
    });

    socket.on('playMediaState', ({ roomId }) => {
      const room = getRoom(roomId);
      if (room) {
        room.play();
        io.to(roomId).emit('mediaState', { state: 'playing' });
      }
    });

    socket.on('seekMedia', ({ roomId, position }) => {
      const room = getRoom(roomId);
      if (room) {
        room.seek(position);
        io.to(roomId).emit('mediaState', { state: 'seeking', position });
      }
    });

    socket.on('setLoop', ({ roomId, loop }) => {
      const room = getRoom(roomId);
      if (room) {
        room.setLoop(loop);
        io.to(roomId).emit('mediaState', { state: 'loop', loop });
      }
    });
    
    socket.on('getProducers', ({ roomId }, callback) => {
      const room = getRoom(roomId);
      if (room) {
        const ids = [];
        if (room.videoProducer) ids.push(room.videoProducer.id);
        if (room.audioProducer) ids.push(room.audioProducer.id);
        callback({ 
          producerIds: ids,
          state: {
            loop: room.isLooping,
            playing: !room.isPaused
          }
        });
      } else {
        callback({ producerIds: [] });
      }
    });
  });

  return io;
}
