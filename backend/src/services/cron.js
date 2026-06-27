import cron from 'node-cron';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { Media } from '../models/Media.js';
import { RoomModel } from '../models/Room.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function initCronJobs() {
  cron.schedule('0 * * * *', async () => {
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const oldMedia = await Media.find({ createdAt: { $lt: twentyFourHoursAgo } });
      
      for (const media of oldMedia) {
        const isUsedInRoom = await RoomModel.exists({ currentMediaId: media.uploadId });
        
        if (!isUsedInRoom) {
          const basePath = path.resolve(__dirname, `../../uploads/${media.uploadId}`);
          const pathsToDelete = [
            basePath,
            `${basePath}.webm`,
            `${basePath}.mkv`,
            `${basePath}.json`
          ];

          for (const p of pathsToDelete) {
            try {
              await fs.unlink(p);
            } catch (err) {
              if (err.code !== 'ENOENT') console.error(`Failed to delete ${p}:`, err);
            }
          }
          
          await Media.findByIdAndDelete(media._id);
        }
      }
    } catch (err) {
      console.error('Error in cleanup cron job:', err);
    }
  });
}
