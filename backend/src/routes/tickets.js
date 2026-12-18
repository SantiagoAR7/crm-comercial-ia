import { monthBounds, currentMonth, previousMonth, backupManifest, backupPart } from '../services/ticket-history.js';
import { advanceArchive } from '../services/ticket-delivery.js';
import { Router } from 'express';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { ticketDb, dbResult } from '../services/ticket-supabase.js';
import { validateReview, decodeImage, technicians } from '../services/ticket-validation.js';

export const ticketsRouter = Router();
export const ticketIntegrationRouter = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const handle = fn => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try { await fn(req, res); } catch (error) { res.status(error.status || 400).json({ error: error.status ? error.message : 'Revisa los datos enviados.' }); }
};
function validId(id) { if (!uuidPattern.test(id)) throw new Error('Identificador inválido.'); return id; }
function applyBaseFilters(query, req) {
  query = query.or('is_test.eq.false,file_id.like.codex-test-replay-%');
  const month=String(req.query.month || currentMonth());
  if(month!=='TODOS'){const {start,end}=monthBounds(month);query=query.gte('received_at',start).lt('received_at',end);}
  if (req.query.technician) {
    if (!technicians.includes(req.query.technician)) throw new Error('Técnico inválido.');
    query = query.eq('technician', req.query.technician);
  }
  if (req.query.bot_alias) {
    if (req.query.bot_alias !== 'Pagos Tarjeta') throw new Error('Bot inválido.');
    query = query.eq('bot_alias', 'Pagos Tarjeta');
  }
  return query;
}
function applyStatusFilter(query, status) {
  if (status === 'TODAS') return query;
  if (!['PENDIENTE','APROBADA','RECHAZADA','PAGADO','LIQUIDADO'].includes(status)) throw new Error('Estado inválido.');
  query = query.eq('status', status==='PAGADO'||status==='LIQUIDADO'?'APROBADA':status);
  if(status==='LIQUIDADO')return query.not('liquidated_at','is',null);
  if(status==='PAGADO')return query.not('paid_at','is',null).is('liquidated_at',null);
  if(status==='APROBADA')return query.is('paid_at',null).is('liquidated_at',null);
  return query;
}
function liquidatedSummary(rows) {
  return rows.reduce((summary,row)=>{
    const amount=Number(row.reviewed_data?.amount);
    if(Number.isFinite(amount)){summary.total=Math.round((summary.total+amount)*100)/100;summary.count+=1;}
    const currency=String(row.reviewed_data?.currency||'').trim().toUpperCase();
    if(currency)summary.currency=summary.currency&&summary.currency!==currency?'VARIAS':currency;
    return summary;
  },{total:0,count:0,currency:'EUR'});
}
function requireReviewers(req, res, next) {
  const allowed = String(process.env.TICKETS_REVIEWER_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(String(req.ticketsUser?.email || '').toLowerCase())) return res.status(403).json({ error: 'No tienes permisos para revisar facturas.' });
  return next();
}
ticketsRouter.use(requireReviewers);
ticketIntegrationRouter.use((req, res, next) => {
  const expected = process.env.TICKETS_INGEST_SECRET || '';
  const actual = req.get('x-tickets-secret') || '';
  const a = Buffer.from(expected), b = Buffer.from(actual);
  if (!a.length || a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: 'Integración no autorizada.' });
  return next();
});

ticketsRouter.get('/', handle(async (req, res) => {
  const db = ticketDb();
  let query = applyBaseFilters(db.from('ticket_submissions').select('id,technician,bot_alias,status,paid_at,paid_by,liquidated_at,liquidated_by,received_at,reviewed_at,reviewed_by,rejection_reason,reviewed_data,proposed_data,version,is_test', { count: 'exact' }), req);
  const sort=String(req.query.sort||'received_desc');
  if(!['received_desc','technician_asc','technician_desc'].includes(sort))throw new Error('Orden inválido.');
  if(sort!=='received_desc')query=query.order('technician',{ascending:sort==='technician_asc',nullsFirst:false});
  query=query.order('received_at',{ascending:false}).order('id');
  const status = String(req.query.status || 'PENDIENTE');
  query=applyStatusFilter(query,status);
  const summaryRows = dbResult(await applyBaseFilters(db.from('ticket_submissions').select('reviewed_data'), req).eq('status','APROBADA').not('liquidated_at','is',null).limit(10000));
  const page = Math.max(0, Math.min(100000, Math.floor(Number(req.query.page) || 0)));
  const result = await query.range(page * 50, page * 50 + 49);
  res.json({ data: dbResult(result), total: result.count, page, pageSize: 50, liquidated: liquidatedSummary(summaryRows) });
}));
ticketsRouter.get('/:id', handle(async (req, res) => {
  const db = ticketDb();
  const row = dbResult(await db.from('ticket_submissions').select('*').eq('id', validId(req.params.id)).single());
  if(row.ocr_error&&!row.proposed_data.amount_warning)row.proposed_data={...row.proposed_data,amount_warning:'No se pudo leer el documento con seguridad. Revisa y confirma el importe con la foto original.'};
  const signed = dbResult(await db.storage.from('ticket-evidence').createSignedUrl(row.storage_path, 600));
  const history = dbResult(await db.from('ticket_audit').select('*').eq('submission_id', row.id).order('created_at'));
  const tasks = dbResult(await db.from('ticket_outbox').select('id,destination,version,status,attempts,last_error,created_at').eq('submission_id', row.id));
  res.json({ data: row, imageUrl: signed.signedUrl, history, tasks:tasks.map(t=>({...t,label:t.destination==='TELEGRAM'?(row.paid_at&&t.version===row.version?'Aviso de pago':'Respuesta de revisión'):'OneDrive y Tickets Técnicos'})) });
}));
ticketsRouter.post('/:id/decision', handle(async (req, res) => {
  const body = req.body || {};
  if (!['APROBADA', 'RECHAZADA'].includes(body.status) || !Number.isInteger(body.version)) throw new Error('Decisión inválida.');
  const reason = String(body.reason || '').trim();
  if (body.status === 'RECHAZADA' && (!reason || reason.length > 2000)) return res.status(400).json({ error: 'Indica el motivo de rechazo (máximo 2000 caracteres).' });
  let reviewed = {};
  if(body.status==='APROBADA'){
    const existing=dbResult(await ticketDb().from('ticket_submissions').select('proposed_data,ocr_error').eq('id',validId(req.params.id)).single());
    if((existing.proposed_data?.amount_warning||existing.ocr_error)&&body.amount_confirmed!==true)throw new Error('Confirma el importe contrastándolo con la imagen original.');
  }
  if (body.status === 'APROBADA') {
    try { reviewed = validateReview(body.data); } catch (error) { return res.status(400).json({ error: error.message }); }
  }
  const data = dbResult(await ticketDb().rpc('review_ticket', { p_id: validId(req.params.id), p_version: body.version, p_status: body.status, p_actor: req.ticketsUser.email, p_reason: reason, p_data: reviewed }));
  res.json({ data });
}));

ticketsRouter.post('/:id/paid',handle(async(req,res)=>{
  if(!Number.isInteger(req.body?.version))throw new Error('Versión inválida.');
  const data=dbResult(await ticketDb().rpc('mark_ticket_paid',{p_id:validId(req.params.id),p_version:req.body.version,p_actor:req.ticketsUser.email}));
  res.json({data});
}));

ticketsRouter.post('/:id/liquidated',handle(async(req,res)=>{
  if(!Number.isInteger(req.body?.version))throw new Error('Versión inválida.');
  const data=dbResult(await ticketDb().rpc('mark_ticket_liquidated',{p_id:validId(req.params.id),p_version:req.body.version,p_actor:req.ticketsUser.email}));
  res.json({data});
}));

ticketsRouter.post('/manual', handle(async (req, res) => {
  const b = req.body || {};
  if (!technicians.includes(b.technician)) throw new Error('Técnico inválido.');
  let bytes;
  try { bytes = decodeImage(b.image_base64, b.mime_type); } catch (error) { return res.status(400).json({ error: error.message }); }
  const db = ticketDb();
  const id = randomUUID();
  const hash = createHash('sha256').update(bytes).digest('hex');
  const extension = b.mime_type === 'image/png' ? 'png' : 'jpg';
  const path = `manual/${b.technician.replace(/\s+/g, '-').toLowerCase()}/${id}.${extension}`;
  const upload = await db.storage.from('ticket-evidence').upload(path, bytes, { contentType: b.mime_type, upsert: false });
  if (upload.error) {
    const error = new Error('No se pudo guardar la foto del ticket.'); error.status = 503; throw error;
  }
  const insert = await db.from('ticket_submissions').insert({
    bot_id: 'manual',
    chat_id: `manual-${b.technician}`,
    message_id: id,
    bot_alias: 'Carga manual',
    technician: b.technician,
    file_id: `manual-${id}`,
    file_unique_id: hash,
    storage_path: path,
    sha256: hash,
    mime_type: b.mime_type,
    source_received_at: new Date().toISOString(),
    proposed_data: { technician: b.technician, currency: 'EUR', document_type: 'TICKET' },
    ocr_error: 'Carga manual desde Gestión documental. Revisa los datos con la foto original.',
  }).select('id,technician,bot_alias,status,paid_at,paid_by,liquidated_at,liquidated_by,received_at,reviewed_at,reviewed_by,rejection_reason,reviewed_data,proposed_data,version,is_test').single();
  res.status(201).json({ data: dbResult(insert) });
}));

ticketIntegrationRouter.post('/intake', handle(async (req, res) => {
  const b = req.body || {};
  for (const key of ['bot_id', 'chat_id', 'message_id']) if (!/^-?\d{1,20}$/.test(String(b[key] || ''))) return res.status(400).json({ error: `Falta ${key} válido.` });
  if (!/^[a-zA-Z0-9_ -]{1,100}$/.test(String(b.bot_alias || ''))) throw new Error('Alias inválido.');
  if (b.technician && !technicians.includes(b.technician) && !(b.technician==='Pagos Tarjeta' && b.bot_alias==='Pagos Tarjeta')) throw new Error('Técnico inválido.');
  if (typeof b.file_id !== 'string' || !b.file_id || typeof b.file_unique_id !== 'string' || !b.file_unique_id) throw new Error('Falta identidad del archivo.');
  const db = ticketDb();
  const identity = { bot_id: String(b.bot_id), chat_id: String(b.chat_id), message_id: String(b.message_id) };
  let lookup = db.from('ticket_submissions').select('id,status');
  for (const [key, value] of Object.entries(identity)) lookup = lookup.eq(key, value);
  const existing = dbResult(await lookup.maybeSingle());
  if (existing) return res.json({ data: existing, duplicate: true });
  let bytes;
  try { bytes = decodeImage(b.image_base64, b.mime_type); } catch (error) { return res.status(400).json({ error: error.message }); }
  const hash = createHash('sha256').update(bytes).digest('hex');
  const extension = b.mime_type === 'image/png' ? 'png' : 'jpg';
  const path = `${identity.bot_id}/${identity.chat_id}/${identity.message_id}.${extension}`;
  // A deterministic path plus upsert:false keeps the first received original immutable.
  const upload = await db.storage.from('ticket-evidence').upload(path, bytes, { contentType: b.mime_type, upsert: false });
  if (upload.error) {
    // A simultaneous delivery may already have stored the same bytes.
    const stored = await db.storage.from('ticket-evidence').download(path);
    if (stored.error || createHash('sha256').update(Buffer.from(await stored.data.arrayBuffer())).digest('hex') !== hash) {
      const error = new Error('No se pudo guardar la evidencia original.'); error.status = 503; throw error;
    }
  }
  const sourceReceivedAt = b.source_received_at && Number.isFinite(Date.parse(b.source_received_at)) ? new Date(b.source_received_at).toISOString() : null;
  const prior = dbResult(await db.from('ticket_submissions').select('id,status').eq('bot_id',identity.bot_id).eq('chat_id',identity.chat_id).eq('sha256',hash).order('received_at',{ascending:false}).limit(1).maybeSingle());
  let technician=technicians.includes(b.technician)?b.technician:null;
  if(!technician&&b.bot_alias==='Pagos Tarjeta'){
    const matches=dbResult(await db.from('ticket_submissions').select('technician').eq('chat_id',identity.chat_id).eq('is_test',false).neq('bot_alias','Pagos Tarjeta'));
    const candidates=[...new Set(matches.map(x=>x.technician).filter(x=>technicians.includes(x)))];
    if(candidates.length===1)technician=candidates[0];
  }
  const insert = await db.from('ticket_submissions').upsert({ is_test: b.file_id.startsWith('codex-test-'), source_received_at: sourceReceivedAt, previous_submission_id: prior?.status==='RECHAZADA'?prior.id:null, ...identity, bot_alias: b.bot_alias, technician, file_id: b.file_id, file_unique_id: b.file_unique_id, storage_path: path, sha256: hash, mime_type: b.mime_type, proposed_data: b.proposed_data || {}, ocr_error: String(b.ocr_error || '').slice(0, 1000) || null }, { onConflict: 'bot_id,chat_id,message_id', ignoreDuplicates: true }).select('id,status');
  dbResult(insert);
  if (insert.data.length) return res.status(201).json({ data: insert.data[0], duplicate: false });
  let concurrent = db.from('ticket_submissions').select('id,status');
  for (const [key, value] of Object.entries(identity)) concurrent = concurrent.eq(key, value);
  return res.json({ data: dbResult(await concurrent.single()), duplicate: true });
}));

ticketIntegrationRouter.post('/tasks/claim', handle(async (_req, res) => {
  const db = ticketDb();
  const tasks = dbResult(await db.rpc('claim_ticket_task'));
  if (!tasks.length) return res.json({ data: null });
  const task = tasks[0];
  const submission = dbResult(await db.from('ticket_submissions').select('*').eq('id', task.submission_id).single());
  const signed = task.destination==='ARCHIVE_EXPORT' ? dbResult(await db.storage.from('ticket-evidence').createSignedUrl(submission.storage_path, 600)) : null;
  res.json({ data: { task, submission, imageUrl: signed?.signedUrl || null } });
}));
ticketIntegrationRouter.post('/tasks/:id/finish', handle(async (req, res) => {
  const b = req.body || {};
  if (!['COMPLETADA','ERROR','INCIERTA'].includes(b.status)) throw new Error('Estado inválido.');
  const data = dbResult(await ticketDb().rpc('finish_ticket_task', { p_id: validId(req.params.id), p_lease: validId(b.lease_token || ''), p_status: b.status, p_result: b.result || {}, p_error: String(b.error || '') }));
  res.json({ data });
}));

// OCR cannot change the reviewed fields or reopen a decision.
ticketIntegrationRouter.post('/submissions/:id/extraction', handle(async (req,res) => {
  const b=req.body||{};
  if(!b.data||typeof b.data!=='object'||Array.isArray(b.data)||JSON.stringify(b.data).length>15000)throw new Error('Extracción inválida.');
  const applied=dbResult(await ticketDb().rpc('update_ticket_extraction',{p_id:validId(req.params.id),p_data:b.data,p_error:String(b.error||'')}));
  res.json({ok:true,applied});
}));
ticketIntegrationRouter.post('/tasks/:id/archive/next', handle(async (req,res) => {
  const b=req.body||{};
  const db=ticketDb();
  const task=dbResult(await db.from('ticket_outbox').select('*').eq('id',validId(req.params.id)).single());
  if(task.status!=='EN_PROCESO'||task.lease_token!==validId(b.lease_token||'')||Date.parse(task.lease_until)<Date.now()){
    return res.status(409).json({error:'Bloqueo de tarea caducado o inválido.'});
  }
  const submission=dbResult(await db.from('ticket_submissions').select('*').eq('id',task.submission_id).single());
  res.json(await advanceArchive(db,task,submission,b));
}));

// Monthly copies include every decision state and the original image; CRM originals are retained.
ticketIntegrationRouter.post('/history/manifest', handle(async (req,res)=>{
  res.json(await backupManifest(String(req.body?.month||previousMonth()),req.body?.test===true));
}));
ticketIntegrationRouter.post('/history/part', handle(async (req,res)=>{
  const data=await backupPart(req.body||{});
  res.type('application/gzip').set('Content-Disposition','attachment; filename="historial.json.gz"').send(data);
}));
