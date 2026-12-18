const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('@xhayper/discord-rpc');

const APP_ID = '1583492787234406442';
const HOST = '127.0.0.1';
const PORT = Number(process.env.ALEX_MUSIC_PORT || 4174);
const WEB_ROOT = path.resolve(__dirname, '..');
const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

const rpc = new Client({ clientId: APP_ID });
let connected = false;
let connecting = false;
let enabled = false;
let latestTrack = { title: 'Midnight Drive', artist: 'Ayaan S. · Noor K.', playing: true };

function log(message) {
  console.log(`[Alex Music RPC] ${message}`);
}

async function publishPresence() {
  if (!connected || !enabled || !rpc.user) return;
  if (!latestTrack.playing) {
    await rpc.user.clearActivity().catch(error => log(`Could not clear activity: ${error.message}`));
    return;
  }
  await rpc.user.setActivity({
    name: 'Alex Music',
    type: 2,
    details: latestTrack.title.slice(0, 128),
    state: latestTrack.artist.slice(0, 128),
    instance: false
  });
}

function connectDiscord() {
  if (connecting || connected) return;
  connecting = true;
  rpc.login()
    .then(() => {
      connected = true;
      log('Connected to Discord desktop.');
      return publishPresence();
    })
    .catch(error => {
      connected = false;
      log(`Discord desktop not connected yet (${error.message}). Retrying shortly.`);
    })
    .finally(() => { connecting = false; });
}

rpc.on('ready', () => {
  connected = true;
  log('Rich Presence is ready.');
  publishPresence().catch(error => log(`Presence update failed: ${error.message}`));
});
rpc.on('error', error => {
  connected = false;
  log(`Discord RPC error: ${error.message}`);
});
setInterval(connectDiscord, 5000).unref();
connectDiscord();

function sendJson(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 8192) {
        reject(new Error('Request body too large'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
    request.on('error', reject);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${HOST}:${PORT}`);

  if (url.pathname === '/api/rpc/status' && request.method === 'GET') {
    return sendJson(response, 200, { connected, enabled });
  }

  if (url.pathname === '/api/rpc/presence' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      if (typeof body.enabled !== 'boolean') return sendJson(response, 400, { error: 'Expected an enabled boolean.' });
      enabled = body.enabled;
      if (typeof body.title === 'string') latestTrack.title = body.title.trim().slice(0, 128) || 'Alex Music';
      if (typeof body.artist === 'string') latestTrack.artist = body.artist.trim().slice(0, 128) || 'Now playing';
      if (typeof body.playing === 'boolean') latestTrack.playing = body.playing;
      if (!connected) return sendJson(response, 503, { error: 'Open the Discord desktop app, then try again.' });
      await publishPresence();
      return sendJson(response, 200, { connected, enabled });
    } catch (error) {
      return sendJson(response, 400, { error: error.message || 'Invalid request.' });
    }
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD, POST' });
    return response.end('Method not allowed');
  }

  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { response.writeHead(400); return response.end('Bad request'); }
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.resolve(WEB_ROOT, `.${pathname}`);
  if (filePath !== WEB_ROOT && !filePath.startsWith(`${WEB_ROOT}${path.sep}`)) {
    response.writeHead(403);
    return response.end('Forbidden');
  }
  if (filePath.includes(`${path.sep}node_modules${path.sep}`) || filePath.includes(`${path.sep}.git${path.sep}`)) {
    response.writeHead(404);
    return response.end('Not found');
  }
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      response.writeHead(404);
      return response.end('Not found');
    }
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    if (request.method === 'HEAD') return response.end();
    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(PORT, HOST, () => {
  log(`Alex Music desktop companion: http://${HOST}:${PORT}`);
  log('Keep Discord desktop open. RPC is only available on this computer, not in the Android APK.');
});

function shutdown() {
  enabled = false;
  if (connected && rpc.user) rpc.user.clearActivity().catch(() => {});
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
