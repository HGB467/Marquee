import { Server as TusServer, EVENTS } from '@tus/server';
import { FileStore } from '@tus/file-store';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import fs from 'fs/promises';
import { Media } from '../models/Media.js';
import { env } from '../config/env.js';
import { verifyToken, parseCookies } from '../utils/auth.js';
import { isValidRoomId, sanitizeText } from '../utils/validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../../uploads');

const tusServer = new TusServer({
  path: '/uploads',
  datastore: new FileStore({ directory: uploadsDir }),
  maxSize: env.maxUploadBytes,
  allowedCredentials: true,
  allowedOrigins: env.corsOrigins,
  async onUploadCreate(req, upload) {
    const cookies = parseCookies(req.headers.get('cookie'));
    const user = verifyToken(cookies.auth_token);
    if (!user) {
      throw { status_code: 401, body: 'Authentication required to upload' };
    }

    const roomId = upload.metadata?.roomId;
    if (!isValidRoomId(roomId)) {
      throw { status_code: 400, body: 'Invalid room id' };
    }

    const filetype = upload.metadata?.filetype || '';
    if (filetype && !filetype.startsWith('video/')) {
      throw { status_code: 400, body: 'Only video files can be uploaded' };
    }

    const filename = sanitizeText(upload.metadata?.filename, 255) || 'video';

    return {
      metadata: { ...upload.metadata, filename, userId: user.id },
    };
  },
});

export function handleTusRequest(req, res) {
  return tusServer.handle(req, res);
}

export function initTus(io) {
  tusServer.on(EVENTS.POST_FINISH, async (req, res, upload) => {
    const uploadId = upload.id;
    const roomId = upload.metadata?.roomId;
    const userId = upload.metadata?.userId;
    const filename = upload.metadata?.filename || uploadId;
    if (!isValidRoomId(roomId)) return;

    try {
      await Media.create({ uploadId, uploader: userId, roomId, filename, status: 'uploading' });
    } catch (err) {
      console.error('Failed to create Media record:', err);
    }

    const inputPath = path.join(uploadsDir, uploadId);
    const outputPath = path.join(uploadsDir, `${uploadId}.webm`);
    const jsonPath = path.join(uploadsDir, `${uploadId}.json`);

    fs.unlink(jsonPath).catch(() => {});

    if (process.env.LIVE_TRANSCODE === '1') {
      await Media.updateOne({ uploadId }, { status: 'processed' });
      io.to(roomId).emit('processingComplete', { uploadId });
      return;
    }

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
      outputPath,
    ]);

    let duration = 0;

    ffmpeg.stderr.on('data', (data) => {
      const str = data.toString();
      const durationMatch = str.match(/Duration: (\d{2}):(\d{2}):(\d{2}\.\d{2})/);
      if (durationMatch) {
        duration =
          parseInt(durationMatch[1]) * 3600 +
          parseInt(durationMatch[2]) * 60 +
          parseFloat(durationMatch[3]);
      }
      const timeMatch = str.match(/time=(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
      if (timeMatch && duration > 0) {
        const time =
          parseInt(timeMatch[1]) * 3600 +
          parseInt(timeMatch[2]) * 60 +
          parseFloat(timeMatch[3]);
        const progress = (time / duration) * 100;
        io.to(roomId).emit('processingProgress', { progress: Math.min(progress, 99) });
      }
    });

    ffmpeg.on('error', (err) => {
      console.error('ffmpeg spawn error:', err);
      io.to(roomId).emit('processingError', { uploadId });
    });

    ffmpeg.on('close', async (code) => {
      if (code === 0) {
        await Media.updateOne({ uploadId }, { status: 'processed' });
        io.to(roomId).emit('processingComplete', { uploadId });
      } else {
        await Media.updateOne({ uploadId }, { status: 'error' });
        io.to(roomId).emit('processingError', { uploadId });
      }
    });
  });
}
