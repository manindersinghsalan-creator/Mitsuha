const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Client, GatewayIntentBits, ActivityType, Events } = require('discord.js');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !Object.hasOwn(process.env, match[1])) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';
const BRIDGE_KEY = process.env.ALEX_MUSIC_BRIDGE_KEY || '';
const ALLOWED_ORIGINS = new Set((process.env.ALEX_MUSIC_ALLOWED_ORIGINS || 'https://localhost,capacitor://localhost').split(',').map(value => value.trim()).filter(Boolean));
const MAX_BODY = 4096;

if (!BOT_TOKEN) {
  console.error('Missing DISCORD_BOT_TOKEN. Configure it in discord-bridge/.env or your host environment.');
  process.exit(1);
}
if (Buffer.byteLength(BRIDGE_KEY) < 32) {
  console.error('Set ALEX_MUSIC_BRIDGE_KEY to a random secret of at least 32 characters.');
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
let botReady = false;
let enabled = false;
let playing = false;
let activity = { title: '', artist: '' };

client.once(Events.ClientReady, readyClient => {
  botReady = true;
  console.log(`Discord bot connected as ${readyClient.user.tag}`);
});
client.on('error', error => console.error(`Discord gateway error: ${error.message}`));
client.login(BOT_TOKEN).catch(error => {
  console.error(`Discord bot login failed: ${error.message}`);
  process.exit(1);
});

function authorized(request) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.authorization || '');
  if (!match) return false;
  const supplied = Buffer.from(match[1]);
  const expected = Buffer.from(BRIDGE_KEY);
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}
function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin'
  };
}
function sendJson(response, status, body, origin) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...(origin ? corsHeaders(origin) : {})
  });
  response.end(JSON.stringify(body));
}
function readJson(request) {
  return new Promise((resolve, reject) => {
    let text = '';
    request.on('data', chunk => {
      text += chunk;
      if (Buffer.byteLength(text) > MAX_BODY) {
        reject(new Error('Request body too large.'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try { resolve(JSON.parse(text || '{}')); }
      catch { reject(new Error('Invalid JSON.')); }
    });
    request.on('error', reject);
  });
}
function cleanText(value, fallback) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 100) || fallback : fallback;
}
function applyPresence() {
  if (!botReady) return false;
  if (!enabled || !playing) {
    client.user.setPresence({ activities: [], status: 'online' });
    return true;
  }
  const display = `${activity.title} — ${activity.artist}`.slice(0, 128);
  client.user.setPresence({
    activities: [{ name: display, type: ActivityType.Listening }],
    status: 'online'
  });
  return true;
}

const server = http.createServer(async (request, response) => {
  const origin = request.headers.origin || '';
  if (origin && !ALLOWED_ORIGINS.has(origin)) return sendJson(response, 403, { error: 'Origin is not allowed.' });

  if (request.method === 'OPTIONS') {
    if (!origin || !ALLOWED_ORIGINS.has(origin)) return sendJson(response, 403, { error: 'Origin is not allowed.' });
    response.writeHead(204, corsHeaders(origin));
    return response.end();
  }

  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  if (!['/api/status', '/api/presence'].includes(url.pathname)) return sendJson(response, 404, { error: 'Not found.' }, origin);
  if (!authorized(request)) return sendJson(response, 401, { error: 'Invalid bridge key.' }, origin);
  if (!botReady) return sendJson(response, 503, { error: 'Discord bot is connecting; try again in a moment.' }, origin);

  if (url.pathname === '/api/status' && request.method === 'GET') {
    return sendJson(response, 200, { connected: botReady, enabled, applicationId: process.env.DISCORD_APPLICATION_ID || null }, origin);
  }
  if (url.pathname === '/api/presence' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      if (typeof body.enabled !== 'boolean') return sendJson(response, 400, { error: 'Expected enabled to be true or false.' }, origin);
      enabled = body.enabled;
      if (typeof body.playing === 'boolean') playing = body.playing;
      if (body.enabled) {
        activity = {
          title: cleanText(body.title, 'Alex Music'),
          artist: cleanText(body.artist, 'Now playing')
        };
      }
      applyPresence();
      return sendJson(response, 200, { connected: botReady, enabled }, origin);
    } catch (error) {
      return sendJson(response, 400, { error: error.message || 'Invalid request.' }, origin);
    }
  }
  return sendJson(response, 405, { error: 'Method not allowed.' }, origin);
});

server.listen(PORT, HOST, () => {
  console.log(`Alex Music Discord bot bridge listening on ${HOST}:${PORT}`);
  console.log(`Allowed web origins: ${[...ALLOWED_ORIGINS].join(', ')}`);
});

function shutdown() {
  enabled = false;
  if (botReady) client.user.setPresence({ activities: [], status: 'online' });
  server.close(() => client.destroy());
  setTimeout(() => { client.destroy(); process.exit(0); }, 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
