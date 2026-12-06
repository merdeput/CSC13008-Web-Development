import 'dotenv/config';
import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';
import multer from 'multer';
import sharp from 'sharp';
import { fileTypeFromBuffer } from 'file-type';
import sanitizeHtml from 'sanitize-html';

const db = new PrismaClient();
const bucket = process.env.SUPABASE_BUCKET || 'chat-images';
const storage = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket) : null;
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 65536 });
const connections = new Map();
const clean = html => sanitizeHtml(html, { allowedTags: ['p', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'a', 'br'], allowedAttributes: { a: ['href', 'title'] }, allowedSchemes: ['http', 'https', 'mailto'], allowProtocolRelative: false, disallowedTagsMode: 'discard', transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }) } });
const present = m => ({ ...m, sequence: m.sequence.toString(), image: m.image ? { id: m.image.id, url: `/api/images/${m.image.id}` } : null });
const handler = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
app.get(['/rooms', '/api/rooms'], handler(async (_req, res) => {
  const rooms = await db.room.findMany({ orderBy: { name: 'asc' }, include: { messages: { orderBy: { sequence: 'desc' }, take: 1, include: { image: true } } } });
  res.json(rooms.map(({ messages, ...room }) => ({ ...room, lastMessage: messages[0] ? present(messages[0]) : null })));
}));
app.get(['/rooms/:roomId/messages', '/api/rooms/:roomId/messages'], handler(async (req, res) => {
  if (!await db.room.findUnique({ where: { id: req.params.roomId } })) return res.sendStatus(404);
  const cursor = String(req.query.after || '0');
  if (!/^\d{1,19}$/.test(cursor)) return res.status(400).json({ error: 'Invalid cursor' });
  const rows = await db.message.findMany({ where: { roomId: req.params.roomId, sequence: { gt: BigInt(cursor) } }, include: { image: true }, orderBy: { sequence: 'asc' }, take: 101 });
  res.json({ messages: rows.slice(0, 100).map(present), hasMore: rows.length > 100 });
}));
app.get(['/images/:id', '/api/images/:id'], handler(async (req, res) => {
  if (!storage) return res.status(503).json({ error: 'Image storage is not configured' });
  if (!/^[a-f0-9-]{36}$/i.test(req.params.id)) return res.sendStatus(404);
  const image = await db.image.findUnique({ where: { id: req.params.id } });
  if (!image) return res.sendStatus(404);
  const { data, error } = await storage.download(image.key);
  if (error || !data) return res.sendStatus(404);
  res.set('Content-Type', 'image/jpeg');
  res.set('Cache-Control', image.status === 'attached' ? 'public, max-age=3600' : 'no-store');
  res.send(Buffer.from(await data.arrayBuffer()));
}));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
app.post(['/uploads', '/api/uploads'], upload.single('image'), handler(async (req, res) => {
  if (!storage) return res.status(503).json({ error: 'Image storage is not configured' });
  if (!req.file) return res.status(400).json({ error: 'Select an image' });
  const type = await fileTypeFromBuffer(req.file.buffer);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type?.mime)) return res.status(400).json({ error: 'Only JPEG, PNG and WebP are accepted' });
  let bytes;
  try { bytes = await sharp(req.file.buffer, { failOn: 'warning', limitInputPixels: 40000000 }).rotate().toColourspace('srgb').resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85, progressive: true }).toBuffer(); }
  catch { return res.status(400).json({ error: 'The image could not be decoded' }); }
  const id = randomUUID(), key = `${id}.jpg`;
  // Create the pending record first so a failed upload can be reclaimed too.
  await db.image.create({ data: { id, key } });
  const { error } = await storage.upload(key, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) return res.status(502).json({ error: 'Image upload failed. Please retry.' });
  res.json({ id, url: `/api/images/${id}` });
}));
app.use((err, _req, res, _next) => { console.error(err); res.status(err instanceof multer.MulterError ? 400 : 500).json({ error: err instanceof multer.MulterError ? 'Image must be at most 5 MB' : 'Server error' }); });
function send(ws, value) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(value)); }
function presence(roomId) {
  const members = [...connections.values()].filter(state => state.roomId === roomId).map(state => ({ id: state.id, name: state.name }));
  for (const [client, state] of connections) if (state.roomId === roomId) send(client, { type: 'presence', roomId, members });
}
function leave(state) { if (state.roomId) { const roomId = state.roomId; console.log('leave', { connectionId: state.id, roomId }); state.roomId = null; presence(roomId); } }
wss.on('connection', ws => {
  const state = { id: randomUUID(), roomId: null, name: 'Guest', queue: Promise.resolve() }; connections.set(ws, state);
  ws.on('message', raw => { state.queue = state.queue.then(async () => {
    let data; try { data = JSON.parse(raw.toString()); } catch { return send(ws, { type: 'error', error: 'Invalid JSON' }); }
    if (data.type === 'leave') { leave(state); return; }
    if (data.type === 'join') {
      leave(state);
      if (typeof data.roomId !== 'string' || !await db.room.findUnique({ where: { id: data.roomId } })) return send(ws, { type: 'error', error: 'Room not found' });
      state.roomId = data.roomId; state.name = typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 50) : 'Guest'; console.log('join', { connectionId: state.id, roomId: state.roomId }); send(ws, { type: 'joined', roomId: state.roomId }); presence(state.roomId); return;
    }
    if (data.type === 'typing' && state.roomId) {
      for (const [client, other] of connections) if (other.roomId === state.roomId && client !== ws) send(client, { type: 'typing', roomId: state.roomId, connectionId: state.id, name: state.name });
      return;
    }
    if (data.type !== 'send') return;
    const key = data.clientKey;
    try {
      if (!state.roomId || data.roomId !== state.roomId) throw new Error('Join this room first');
      if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key)) throw new Error('Invalid message key');
      if (typeof data.sender !== 'string' || !data.sender.trim() || data.sender.trim().length > 50 || typeof data.html !== 'string' || data.html.length > 20000) throw new Error('Invalid message');
      const html = clean(data.html);
      const meaningful = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/[\s\u200b-\u200d\ufeff\u00a0]/g, '');
      if (!meaningful && !data.imageId) throw new Error('Write a message or attach an image');
      const message = await db.$transaction(async tx => {
        // Transaction lock orders commits and cursor assignment across all writers.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(41236781)`;
        const existing = await tx.message.findUnique({ where: { clientKey: key }, include: { image: true } });
        if (existing) { if (existing.roomId !== state.roomId) throw new Error('Message key belongs to another room'); return existing; }
        if (data.imageId) {
          if (typeof data.imageId !== 'string' || !/^[a-f0-9-]{36}$/i.test(data.imageId)) throw new Error('Invalid image');
          const image = await tx.image.findUnique({ where: { id: data.imageId } });
          if (!image || image.status !== 'pending') throw new Error('Image is unavailable');
        }
        const created = await tx.message.create({ data: { roomId: state.roomId, sender: data.sender.trim(), html, clientKey: key }, include: { image: true } });
        if (data.imageId) await tx.image.update({ where: { id: data.imageId }, data: { status: 'attached', messageId: created.id } });
        return tx.message.findUnique({ where: { id: created.id }, include: { image: true } });
      });
      const payload = { type: 'message', message: present(message) };
      for (const [client, other] of connections) if (other.roomId === message.roomId) send(client, payload);
      send(ws, { type: 'ack', clientKey: key, message: present(message) });
    } catch (error) { send(ws, { type: 'failed', clientKey: key, error: error.message || 'Message failed' }); }
  }).catch(error => console.error(error)); });
  ws.on('close', () => { leave(state); connections.delete(ws); console.log('disconnect', { connectionId: state.id }); });
  ws.on('error', console.error);
});
async function cleanup() {
  if (!storage) return;
  const old = await db.image.findMany({ where: { status: 'pending', createdAt: { lt: new Date(Date.now() - 86400000) } }, take: 100 });
  for (const image of old) await db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(41236781)`;
    const current = await tx.image.findUnique({ where: { id: image.id } });
    if (!current || current.status !== 'pending') return;
    const { error } = await storage.remove([image.key]);
    if (!error) await tx.image.delete({ where: { id: image.id } });
    else console.error('Storage cleanup failed', error.message);
  });
}
setInterval(() => cleanup().catch(console.error), 3600000).unref();
cleanup().catch(console.error);
server.listen(Number(process.env.PORT || 3001), () => console.log('Chat server listening'));
