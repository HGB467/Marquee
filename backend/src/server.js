import express from 'express';
import http from 'http';
import cors from 'cors';
import { initSocket } from './socket.js';
import { handleTusRequest, initTus } from './tus.js';

export function startServer(port) {
  const app = express();
  app.use(cors());

  const server = http.createServer(app);
  const io = initSocket(server);
  
  app.all('/uploads', (req, res) => {
    handleTusRequest(req, res);
  });

  app.all('/uploads/:id', (req, res) => {
    handleTusRequest(req, res);
  });
  
  initTus(io);

  server.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}
