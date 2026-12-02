import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const file = () => process.env.AUTO_OT_STORE_FILE || '/app/data/auto-ot-history.json';
let queue = Promise.resolve();
const text = (value, max = 500) => String(value ?? '').trim().slice(0, max);
const date = value => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : '';
};
const keep = (old = {}, fresh = {}) => Object.fromEntries(
  [...new Set([...Object.keys(old), ...Object.keys(fresh)])].map(key => [
    key, fresh[key] === '' || fresh[key] === null || fresh[key] === undefined ? old[key] ?? '' : fresh[key],
  ]),
);

export function normalizeAutoOt(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Registro de OT inválido.');
  const IDOT = text(input.IDOT, 30), NROT = text(input.NROT, 60);
  if (!/^[1-9]\d*$/.test(IDOT) || !NROT || !['expertis_sql', 'bridge'].includes(input.verifiedBy)) {
    throw Error('La OT necesita IDOT, número y confirmación de Expertis.');
  }
  const person = input.person || {}, asset = input.asset || {}, client = input.client || {};
  const notification = input.notification || {};
  const description = text(input.description, 2000);
  const events = (input.events || []).slice(0, 100).map(event => ({
    key: text(event.key, 300), type: text(event.type, 60),
    at: date(event.at), message: text(event.message, 1500),
  })).filter(event => event.key && event.at);
  return {
    id: createHash('sha256').update('expertis|' + IDOT).digest('hex'),
    IDOT, NROT, description, problem: text(input.problem, 12000),
    createdAt: date(input.createdAt), verifiedAt: date(input.verifiedAt) || new Date().toISOString(),
    verifiedBy: input.verifiedBy,
    isTest: input.isTest === true || /\bPRUEBA\b/i.test(description),
    origin: text(input.origin, 100), externalReference: text(input.externalReference, 500),
    externalRequestId: text(input.externalRequestId, 500),
    workflowId: text(input.workflowId, 100), executionId: text(input.executionId, 100),
    person: {
      name: text(person.name, 300), phone: text(person.phone, 100), email: text(person.email, 320),
      address: text(person.address, 1000), city: text(person.city, 200), postalCode: text(person.postalCode, 20),
    },
    asset: {
      id: text(asset.id, 100), description: text(asset.description, 1000),
      brand: text(asset.brand, 200), model: text(asset.model, 300), serial: text(asset.serial, 300),
    },
    client: { id: text(client.id, 100), name: text(client.name, 400) },
    notification: {
      status: ['sent', 'failed', 'pending', 'unknown'].includes(notification.status) ? notification.status : 'unknown',
      to: text(notification.to, 1000), subject: text(notification.subject, 500),
      sentAt: date(notification.sentAt), error: text(notification.error, 1500),
    },
    events,
  };
}

async function read() {
  try {
    const data = JSON.parse(await fs.readFile(file(), 'utf8'));
    if (data.version !== 1 || !Array.isArray(data.orders)) throw Error('Historial de OT inválido.');
    return data;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { version: 1, orders: [] };
  }
}

export function recordAutoOts(inputs) {
  const normalized = inputs.map(normalizeAutoOt);
  const task = queue.then(async () => {
    const data = await read();
    for (const fresh of normalized) {
      const index = data.orders.findIndex(order => order.IDOT === fresh.IDOT);
      if (data.orders.some(order => order.NROT === fresh.NROT && order.IDOT !== fresh.IDOT)) throw Error('Número de OT en conflicto.');
      if (index < 0) {
        data.orders.push(fresh);
        continue;
      }
      const old = data.orders[index];
      if (old.NROT !== fresh.NROT) throw Error('IDOT en conflicto.');
      const notification = (old.notification.status === 'sent' && fresh.notification.status !== 'sent') || (fresh.notification.status === 'unknown' && old.notification.status !== 'unknown')
        ? old.notification : keep(old.notification, fresh.notification);
      const preferOldPerson = !fresh.workflowId && Boolean(old.workflowId || old.externalRequestId);
      data.orders[index] = {
        ...keep(old, fresh), isTest: old.isTest || fresh.isTest,
        person: preferOldPerson ? old.person : keep(old.person, fresh.person), asset: keep(old.asset, fresh.asset),
        client: keep(old.client, fresh.client), notification,
        events: [...new Map([...old.events, ...fresh.events].map(event => [event.key, event])).values()]
          .sort((a, b) => a.at.localeCompare(b.at)).slice(-100),
      };
    }
    await fs.mkdir(path.dirname(file()), { recursive: true });
    await fs.writeFile(file() + '.tmp', JSON.stringify(data), { mode: 0o600 });
    await fs.rename(file() + '.tmp', file());
    return { total: data.orders.length };
  });
  queue = task.catch(() => {});
  return task;
}

export async function autoOts() {
  const data = await read();
  return data.orders.sort((a, b) => (b.createdAt || b.verifiedAt).localeCompare(a.createdAt || a.verifiedAt));
}
