import { Server as TusServer, EVENTS } from '@tus/server';
import { FileStore } from '@tus/file-store';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const tusServer = new TusServer({
  path: '/uploads',
  datastore: new FileStore({ directory: path.resolve(__dirname, '../uploads') }),
});

export function handleTusRequest(req, res) {
  return tusServer.handle(req, res);
}

export function initTus(io) {
  tusServer.on(EVENTS.POST_FINISH, (req, res, upload) => {
    const uploadId = upload.id;
    const roomId = upload.metadata?.roomId;
    if (!roomId) return;
    
    const inputPath = path.resolve(__dirname, `../uploads/${uploadId}`);
    const outputPath = path.resolve(__dirname, `../uploads/${uploadId}.webm`);

    io.to(roomId).emit('processingStarted', { uploadId });

    const ffmpeg = spawn('ffmpeg', [
      '-y',
      '-i', inputPath,
      '-c:v', 'libvpx',
      '-b:v', '2M',
      '-pix_fmt', 'yuv420p',
      '-deadline', 'realtime',
      '-cpu-used', '4',
      '-force_key_frames', 'expr:gte(t,n_forced*1)',
      '-c:a', 'libopus',
      '-b:a', '128k',
      '-ar', '48000',
      '-f', 'webm',
      outputPath
    ]);

    let duration = 0;
    
    ffmpeg.stderr.on('data', (data) => {
      const str = data.toString();
      const durationMatch = str.match(/Duration: (\d{2}):(\d{2}):(\d{2}\.\d{2})/);
      if (durationMatch) {
        const hours = parseInt(durationMatch[1]);
        const mins = parseInt(durationMatch[2]);
        const secs = parseFloat(durationMatch[3]);
        duration = hours * 3600 + mins * 60 + secs;
      }
      
      const timeMatch = str.match(/time=(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
      if (timeMatch && duration > 0) {
        const hours = parseInt(timeMatch[1]);
        const mins = parseInt(timeMatch[2]);
        const secs = parseFloat(timeMatch[3]);
        const time = hours * 3600 + mins * 60 + secs;
        const progress = (time / duration) * 100;
        io.to(roomId).emit('processingProgress', { progress: Math.min(progress, 99) });
      }
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        io.to(roomId).emit('processingComplete', { uploadId });
      } else {
        io.to(roomId).emit('processingError', { uploadId });
      }
    });
  });
}
