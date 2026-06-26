import { Server as TusServer } from '@tus/server';
import { FileStore } from '@tus/file-store';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const tusServer = new TusServer({
  path: '/uploads',
  datastore: new FileStore({ directory: path.resolve(__dirname, '../uploads') }),
});

export function handleTusRequest(req, res) {
  return tusServer.handle(req, res);
}
