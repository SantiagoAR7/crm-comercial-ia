import { Router } from 'express';
import { createSessionToken, expiredSessionCookie, getSession, sessionCookie, verifyCredentials } from '../services/auth.js';
import { autoOtInbox } from '../services/auto-ot-inbox.js';
import { autoOts, recordAutoOts } from '../services/auto-ot-store.js';
import { autoOtSyncStatus } from '../services/auto-ot-sync.js';
import { requireN8nWebhookAuth } from '../services/webhook-auth.js';

const cookie = 'auto_ot_session', access = 'auto-ot';
export const autoOtAuthRouter = Router(), autoOtRouter = Router(), autoOtIntegrationRouter = Router();
const attempts = new Map();
autoOtAuthRouter.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
autoOtAuthRouter.post('/login', (req, res) => {
  const now = Date.now(), key = req.ip || 'unknown', previous = attempts.get(key);
  const entry = previous?.until > now ? previous : { count: 0, until: now + 900000 };
  if (entry.count >= 5) return res.status(429).json({ error: 'Demasiados intentos. Inténtalo más tarde.' });
  const username = String(req.body?.username || '').trim().toLowerCase();
  if (!verifyCredentials(username, req.body?.password, access)) {
    entry.count++; attempts.set(key, entry);
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }
  attempts.delete(key);
  res.setHeader('Set-Cookie', sessionCookie(createSessionToken(username, access), cookie));
  return res.json({ data: { username } });
});
autoOtAuthRouter.get('/session', (req, res) => {
  const session = getSession(req, cookie, access);
  return session ? res.json({ data: { username: session.email } }) : res.status(401).json({ error: 'Inicia sesión en OT creadas automáticamente.' });
});
autoOtAuthRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie(cookie)); res.json({ ok: true });
});

autoOtRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!getSession(req, cookie, access)) return res.status(401).json({ error: 'Inicia sesión en OT creadas automáticamente.' });
  next();
});
autoOtRouter.get('/', async (req, res, next) => {
  try {
    const all = await autoOts();
    const search = String(req.query.search || '').trim().toLowerCase().slice(0, 150);
    const kind = String(req.query.kind || 'all'), email = String(req.query.email || 'all');
    const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : '';
    const until = /^\d{4}-\d{2}-\d{2}$/.test(req.query.until || '') ? req.query.until : '';
    const filtered = all.filter(ot =>
      (!search || [ot.NROT, ot.IDOT, ot.person.name, ot.person.phone, ot.person.email, ot.person.address, ot.client.name, ot.asset.id, ot.description, ot.externalReference].join(' ').toLowerCase().includes(search)) &&
      (kind === 'all' || (kind === 'test' ? ot.isTest : !ot.isTest)) &&
      (email === 'all' || ot.notification.status === email) &&
      (!from || (ot.createdAt || ot.verifiedAt).slice(0, 10) >= from) &&
      (!until || (ot.createdAt || ot.verifiedAt).slice(0, 10) <= until));
    const page = Math.max(0, Math.min(10000, Math.floor(Number(req.query.page) || 0)));
    res.json({ data: filtered.slice(page * 25, page * 25 + 25), total: filtered.length, page, pageSize: 25,
      summary: { total: all.length, production: all.filter(ot => !ot.isTest).length, test: all.filter(ot => ot.isTest).length, emailSent: all.filter(ot => ot.notification.status === 'sent').length },
      sync: autoOtSyncStatus() });
  } catch (error) { next(error); }
});
autoOtRouter.get('/received', async (req, res, next) => {
  try {
    const all = await autoOtInbox();
    const search = String(req.query.search || '').trim().toLowerCase().slice(0,150);
    const status = String(req.query.status || 'all');
    const rows = all.filter(r => (status === 'all' || r.status === status) && (!search || [r.subject,r.person.name,r.person.phone,r.person.email,r.externalReference,r.NROT].join(' ').toLowerCase().includes(search)));
    const page = Math.max(0,Math.min(10000,Math.floor(Number(req.query.page)||0)));
    res.json({ data: rows.slice(page*25,page*25+25), total: rows.length, page, pageSize:25, summary: { total:all.length, review:all.filter(r=>r.status==='review').length, created:all.filter(r=>r.status==='created').length } });
  } catch(e) { next(e); }
});
autoOtRouter.get('/:id', async (req, res, next) => {
  try {
    if (!/^[a-f0-9]{64}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' });
    const row = (await autoOts()).find(ot => ot.id === req.params.id);
    return row ? res.json({ data: row }) : res.status(404).json({ error: 'No se encontró la OT.' });
  } catch (error) { next(error); }
});
autoOtIntegrationRouter.post('/events', requireN8nWebhookAuth, async (req, res, next) => {
  try {
    const result = await recordAutoOts([req.body]);
    res.json({ ok: true, ...result });
  } catch (error) {
    if (/inválid|necesita|conflicto/i.test(error.message)) return res.status(400).json({ error: error.message });
    next(error);
  }
});
