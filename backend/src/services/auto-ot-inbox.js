import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const file = () => process.env.AUTO_OT_INBOX_FILE || '/app/data/auto-ot-inbox.json';
const text = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const iso = v => v && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : '';
let queue = Promise.resolve();
const outputs = (e, name) => (e.data?.resultData?.runData?.[name] || []).flatMap(r => r.error ? [] : (r.data?.main || []).flatMap(branch => branch || []).map(i => i.json || {}));
const plain = v => text(String(v || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<\s*(?:br\b[^>]*|\/p|\/div|\/tr)>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n\n'), 16000);

export function inboxFromExecution(e, workflowId, confirmed = []) {
  const entrada = workflowId === '8HNe5J3XiH7qExwk';
  // Ignore manual pinned fixtures: only the running mail trigger represents reception.
  if (e.mode === 'manual' || (entrada && e.mode !== 'trigger')) return [];
  const sources = entrada ? outputs(e, '01 - Normalizar correo') : outputs(e, 'Recibir aviso de Workflow 1');
  const stageNames = entrada
    ? ['06 - Normalizar aviso común', '09 - Guardar aviso PENDING', 'REVISIÓN - Datos pendientes']
    : ['01 - Cargar aviso pendiente', '05 - Resolver activo encontrado', '08 - Reservar idempotencia', '10 - Normalizar RESULT_CODE', 'NEEDS_REVIEW - Alta/selección de activo', 'VALIDATION - Marcar NEEDS_REVIEW', 'NO_LICENSE - Marcar WAITING_LICENSE', 'ERROR - Estado final'];
  const stages = stageNames.flatMap(n => outputs(e, n));
  const at = iso(e.stoppedAt || e.startedAt) || new Date().toISOString();
  return sources.filter(j => j.messageId && ['HITACHI', 'PARTICULAR'].includes(j.origen)).map(source => {
    const related = stages.filter(j => j.messageId === source.messageId);
    const j = Object.assign({}, source, ...related);
    const verified = confirmed.find(ot => ot.externalRequestId && ot.externalRequestId === j.createOTRequest?.ExternalRequestId);
    const review = related.some(r => ['NEEDS_REVIEW', 'REVIEW_REQUIRED', 'PENDING_GUARANTEE'].includes(r.estado) || ['REVIEW_REQUIRED', 'PENDING_GUARANTEE'].includes(r.estadoProcesamiento));
    let status = verified ? 'created' : review ? 'review' : j.estado === 'WAITING_LICENSE' ? 'waiting' : ['error', 'crashed'].includes(e.status) ? 'failed' : 'processing';
    if (entrada && !related.length && e.status === 'success') status = 'received';
    const reason = verified ? '' : text(j.motivo || j.motivoRevision || j.bridgeMessage || (status === 'failed' ? e.data?.resultData?.error?.message : ''), 1500);
    const receivedAt = iso(source.fecha) || iso(e.startedAt) || at;
    const subject = text(source.asuntoOriginal || source.asuntoNormalizado);
    const problem = (j.camposFaltantes || []).includes('descripcionAveria') || j.descripcionAveria === source.cuerpo ? '' : plain(j.descripcionAveria);
    return {
      id: createHash('sha256').update('email|' + source.messageId).digest('hex'), messageId: text(source.messageId, 2000),
      status, subject, sender: text(source.remitente, 320), bodyText: plain(source.cuerpo), receivedAt, updatedAt: at,
      reason, missingFields: Array.isArray(j.camposFaltantes) ? j.camposFaltantes.map(v => text(v, 100)).slice(0, 30) : [],
      guarantee: typeof j.garantia === 'boolean' ? j.garantia : null,
      IDOT: verified ? String(verified.IDOT) : '', NROT: verified?.NROT || '', verifiedBy: verified?.verifiedBy || '',
      description: text(problem || subject, 2000), problem,
      createdAt: verified?.createdAt || '', verifiedAt: verified?.verifiedAt || '',
      isTest: j.modoPrueba === true || /\bprueba\b/i.test(subject + ' ' + plain(source.cuerpo)),
      origin: text(j.origen, 100), externalReference: text(j.referenciaExterna), externalRequestId: text(j.createOTRequest?.ExternalRequestId),
      workflowId, executionId: String(e.id),
      person: { name: text(j.nombreUsuarioFinal, 300), phone: text(j.telefono, 100), email: text(j.email, 320), address: text(j.direccion, 1000), city: text(j.poblacion, 200), postalCode: text(j.codigoPostal, 20) },
      asset: { id: text(j.IDActivo, 100), description: text(j.DescActivo, 1000), brand: text(j.marca, 200), model: text(j.modelo, 300), serial: text(j.numeroSerie, 300) },
      client: { id: text(j.idClientePagador || j.IDClienteActivo, 100), name: text(j.ClienteNombre, 400) },
      notification: verified?.notification || { status: 'unknown', to: '', subject: '', sentAt: '', error: '' },
      events: [
        { key: 'received:' + source.messageId, type: 'received', at: receivedAt, message: 'Correo recibido en info@davofrio.com.' },
        { key: 'state:' + e.id + ':' + status, type: status, at, message: ({ created: 'OT confirmada en Expertis.', review: 'Aviso pendiente de revisión.', waiting: 'En espera de una sesión de Expertis.', failed: 'El procesamiento encontró un error.', processing: 'Aviso enviado a creación de OT.', received: 'Aviso recibido y clasificado.' })[status] },
      ],
    };
  });
}

async function read() {
  try {
    const parsed = JSON.parse(await fs.readFile(file(), 'utf8'));
    if (parsed.version !== 1 || !Array.isArray(parsed.notices)) throw Error('Historial de avisos inválido.');
    return parsed;
  } catch (e) { if (e.code !== 'ENOENT') throw e; return { version: 1, notices: [] }; }
}
export function recordInbox(inputs) {
  if (!inputs.length) return Promise.resolve();
  const task = queue.then(async () => {
    const data = await read();
    for (const fresh of inputs) {
      if (!fresh.messageId || !/^[a-f0-9]{64}$/.test(fresh.id)) throw Error('Aviso inválido.');
      const index = data.notices.findIndex(r => r.id === fresh.id);
      if (index < 0) { data.notices.push(fresh); continue; }
      const old = data.notices[index];
      // Entry workflow imports cannot overwrite a later child result, even after a restart.
      const useOld = old.status === 'created' || (old.workflowId !== '8HNe5J3XiH7qExwk' && fresh.workflowId === '8HNe5J3XiH7qExwk') || old.updatedAt > fresh.updatedAt;
      const primary = useOld ? old : fresh;
      data.notices[index] = { ...primary, events: [...new Map([...old.events, ...fresh.events].map(event => [event.key, event])).values()].sort((a,b) => a.at.localeCompare(b.at)).slice(-100) };
    }
    await fs.mkdir(path.dirname(file()), { recursive: true });
    await fs.writeFile(file() + '.tmp', JSON.stringify(data), { mode: 0o600 });
    await fs.rename(file() + '.tmp', file());
  });
  queue = task.catch(() => {}); return task;
}
export async function autoOtInbox() { return (await read()).notices.sort((a,b) => b.receivedAt.localeCompare(a.receivedAt)); }
