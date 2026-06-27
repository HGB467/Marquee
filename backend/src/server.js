import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { initSocket } from './services/socket.js';
import { handleTusRequest, initTus } from './services/tus.js';
import authRouter from './routes/auth.js';
import roomRouter from './routes/room.js';
import { initCronJobs } from './services/cron.js';

export function startServer(port) {
  const app = express();
  app.set('trust proxy', 1);

  const corsOptions = {
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  };

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  app.all('/uploads', handleTusRequest);
  app.all('/uploads/:id', handleTusRequest);

  app.use(cors(corsOptions));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', authRouter);
  app.use('/api/rooms', roomRouter);

  app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    const status = err.status || 500;
    res.status(status).json({
      error: env.isProd && status === 500 ? 'Internal Server Error' : err.message,
    });
  });

  const server = http.createServer(app);
  const io = initSocket(server, corsOptions);

  initTus(io);
  initCronJobs();

  server.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}
