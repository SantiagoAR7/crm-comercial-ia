import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const file = () => process.env.WARRANTY_STORE_FILE || '/app/data/warranty-followup.json';
let queue = Promise.resolve();
const text = (v, max = 300) => String(v ?? '').trim().slice(0, max);
export const workflowIds = ['Pu0dm1oKPsI7w49R', 'QpvXLygRBWlYgQ16'];
export function normalizeWarrantyEvent(input) {
  if (!input || Array.isArray(input) || typeof input !== 'object') throw new Error('Evento inválido.');
  if (!workflowIds.includes(input.workflowId)) throw new Error('Flujo no permitido.');
  if (!['email', 'whatsapp', 'sistema'].includes(input.channel) || !['accepted', 'blocked', 'duplicate', 'failed', 'pending'].includes(input.status)) throw new Error('Estado o canal inválido.');
  if (!input.eventKey || text(input.eventKey, 500) !== input.eventKey || !input.executionId) throw new Error('Falta la identidad del evento.');
  const c = input.context || {};
  const ids = ['IDOT','IDClienteOT','IDActivo','IDClienteActivo','IDClienteEmail','IDActivoEmail'];
  const context = Object.fromEntries(ids.map(k => [k, text(c[k], 150)]));
  for (const k of ['NROT','ClienteOT','RazonSocial','NombreActivo','DescOT','IDEstadoOT','OrigenEmail']) context[k] = text(c[k], k === 'DescOT' ? 1000 : 300);
  const hasIdentity = Boolean(context.IDOT && context.NROT && context.IDClienteOT && context.IDActivo);
  const sameClient = hasIdentity && context.IDClienteActivo === context.IDClienteOT;
  const emailMatch = input.channel !== 'email' || (context.IDClienteEmail === context.IDClienteOT && context.IDActivoEmail === context.IDActivo);
  const linkValidated = Boolean(sameClient && emailMatch);
  // Never attach an ambiguous contact to a named customer or a different case.
  const caseKey = hasIdentity ? JSON.stringify([context.IDOT,context.IDClienteOT,context.IDActivo]) : `incidencia:${input.workflowId}:${text(input.executionId,150)}`;
  const occurredAt = new Date(input.occurredAt || Date.now());
  if (Number.isNaN(occurredAt.getTime())) throw new Error('Fecha inválida.');
  return {
    id: createHash('sha256').update(input.eventKey).digest('hex'), eventKey: input.eventKey, caseKey,
    workflowId: input.workflowId, executionId: text(input.executionId,150), channel: input.channel,
    status: input.status, occurredAt: occurredAt.toISOString(), context,
    destination: text(input.destination,1000), subject: text(input.subject,500),
    message: text(input.message,16000), providerMessageId: text(input.providerMessageId,1000),
    reason: text(input.reason,1500), type: text(input.type,150), linkValidated,
  };
}
async function read() {
  try { const data=JSON.parse(await fs.readFile(file(),'utf8')); if(!Array.isArray(data.events) || !data.cases) throw Error('Historial de garantías inválido.'); return data; }
  catch(e) { if(e.code !== 'ENOENT')throw e; return {events:[],cases:{}}; }
}
async function save(data) {
  await fs.mkdir(path.dirname(file()),{recursive:true});
  await fs.writeFile(file()+'.tmp',JSON.stringify(data),{mode:0o600});
  await fs.rename(file()+'.tmp',file());
}
function serialize(fn) { const task=queue.then(fn); queue=task.catch(()=>{}); return task; }
export function recordWarrantyEvents(inputs) {
  const events=inputs.map(normalizeWarrantyEvent);
  return serialize(async()=>{
    const data=await read(); const existing=new Map(data.events.map(e=>[e.id,e])); let added=0;
    for(const event of events) {
      const old=existing.get(event.id);
      if(old) { if(old.caseKey!==event.caseKey || old.channel!==event.channel || old.status!==event.status)throw Error('Identidad de evento en conflicto.'); continue; }
      existing.set(event.id,event); data.events.push(event); added++;
    }
    if(added)await save(data); return {added,total:data.events.length};
  });
}
export async function warrantyCases() {
  const data=await read(); const grouped=new Map();
  for(const e of data.events) { const arr=grouped.get(e.caseKey) || []; arr.push(e); grouped.set(e.caseKey,arr); }
  return [...grouped].map(([caseKey,events])=>{
    events.sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id));
    const latest=events[0]; const caseId=createHash('sha256').update(caseKey).digest('hex');
    const lastSent=events.find(e=>e.status==='accepted');
    return {id:caseId,caseKey,context:latest.context,lastEventAt:latest.occurredAt,lastSentAt:lastSent?.occurredAt || null,
      events};
  }).sort((a,b)=>b.lastEventAt.localeCompare(a.lastEventAt));
}
