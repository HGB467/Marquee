import express from 'express';
import http from 'http';
import cors from 'cors';
import { initSocket } from './socket.js';
import { handleTusRequest } from './tus.js';

export function startServer(port) {
  const app = express();
  app.use(cors());

  app.all('/uploads', (req, res) => {
    handleTusRequest(req, res);
  });

  app.all('/uploads/:id', (req, res) => {
    handleTusRequest(req, res);
  });

  const server = http.createServer(app);
  initSocket(server);

  server.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}
