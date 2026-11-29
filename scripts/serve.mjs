import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? 'web');
const port = Number(process.argv[3] ?? 8080);
const contentTypes = { html: 'text/html', css: 'text/css', js: 'text/javascript' };

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const path = resolve(root, relative);
    const type = contentTypes[path.split('.').pop()];
    if (!path.startsWith(root + sep) || !type) throw new Error('Missing asset');
    const data = await readFile(path);
    response.setHeader('Content-Type', type + '; charset=utf-8');
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
