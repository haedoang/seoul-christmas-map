import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { boundaries, readers, snapshot } from './seoul.js';

const assets = new Map([
  ['/', ['public/index.html', 'text/html']],
  ['/app.js', ['public/app.js', 'text/javascript']],
  ['/style.css', ['public/style.css', 'text/css']],
  ['/map.js', ['node_modules/maplibre-gl/dist/maplibre-gl.js', 'text/javascript']],
  ['/map.css', ['node_modules/maplibre-gl/dist/maplibre-gl.css', 'text/css']]
].map(([url, [file, type]]) => [url, { type, data: readFileSync(file) }] as const));

createServer(async (req, res) => {
  if ((req.url === '/api/areas' || req.url === '/crowd.json') && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(await snapshot()));
    return;
  }
  if (req.url === '/areas.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(boundaries);
    return;
  }
  if (req.url === '/christmas.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(readFileSync('public/christmas.html'));
    return;
  }
  const all = req.url === '/api/crowd?all';
  if ((all || req.url === '/api/crowd') && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(all ? await Promise.all(readers.map(read => read())) : await readers[0]()));
    return;
  }
  const asset = assets.get(req.url ?? '');
  if (asset) {
    res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8' });
    res.end(asset.data);
    return;
  }
  res.writeHead(404).end();
}).listen(3000, '127.0.0.1', () => console.log('http://127.0.0.1:3000'));
