// A minimal static web server for local development: `npm start`.
// No dependencies, so it works without installing anything.
// (VS Code's "Live Server" extension or any other static server works too.)
//
// Browsers refuse to load ES modules from file:// URLs, which is why the game
// needs to be served over http:// even on your own computer.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.xml': 'application/xml',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.css': 'text/css', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  // Strip the query string and stop "../" from escaping the project folder.
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const safePath = normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = join(ROOT, safePath.endsWith('/') ? safePath + 'index.html' : safePath);
  try {
    const body = await readFile(filePath);
    // no-store: always serve the latest file while developing.
    res.writeHead(200, { 'Content-Type': TYPES[extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, () => console.log(`Dullsville running at http://localhost:${PORT}/  (Ctrl+C to stop)`));
