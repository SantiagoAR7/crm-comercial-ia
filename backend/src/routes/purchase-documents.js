import { Router, raw } from 'express';
import { readFileSync } from 'node:fs';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const error = (message, status) => Object.assign(new Error(message), { status });
export function createPurchaseDocumentsRouter({ fetchImpl = fetch, company = () => process.env.ADMIN_DOCUMENTS_COMPANY_ID || 'DAVOFRIO', getSecret = () => process.env.ADMIN_DOCUMENTS_SECRET || readFileSync('/app/data/admin-documents-secret', 'utf8').trim(), reviewers = () => String(process.env.TICKETS_REVIEWER_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean) } = {}) {
  const router = Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!req.ticketsUser?.email) return res.status(401).json({ error: 'Inicia sesión en Gestión documental.' });
    if (!reviewers().includes(req.ticketsUser.email.toLowerCase())) return res.status(403).json({ error: 'No tienes acceso a estos documentos.' });
    next();
  });
  const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(e.status || 503).json({ error: e.status ? e.message : 'No se pudo consultar la gestión de facturas y albaranes. Inténtalo de nuevo.' }); } };
  async function upstream(path, options = {}) {
    const secret = getSecret();
    if (!secret) throw error('La conexión con facturas y albaranes no está disponible.', 503);
    const r = await fetchImpl(`http://davofrio-admin-documentos:3080${path}`, { ...options, signal: AbortSignal.timeout(20000), headers: { 'x-admin-secret': secret, ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
    const body = await r.json();
    if (!r.ok || body.ok === false) {
      if ([404, 409, 422].includes(r.status)) throw error(r.status === 409 ? 'El expediente ha cambiado o no se puede aprobar. Actualiza la vista.' : r.status === 404 ? 'Documento no encontrado.' : 'Revisa los datos del expediente.', r.status);
      throw error('La conexión con facturas y albaranes no está disponible.', 503);
    }
    return body;
  }
  const testMode=req=>{if(req.query.isTest===undefined||req.query.isTest==='false')return false;if(req.query.isTest==='true')return true;throw error('Selecciona documentos reales o pruebas.',422);};
  async function scopedDetail(id,isTest=false) {
    if (!uuid.test(id)) throw error('Documento no encontrado.', 404);
    const result = await upstream('/cases/' + id);
    if (result.data.document.companyId !== company().toUpperCase() || result.data.document.isTest !== isTest) throw error('Documento no encontrado.', 404);
    return result.data;
  }
  router.post('/manual-upload', raw({type:['application/pdf','image/png','image/jpeg'],limit:'8mb'}), wrap(async(req,res)=>{
    const isTest=testMode(req),mimeType=req.get('content-type')?.split(';')[0];
    if(!Buffer.isBuffer(req.body)||!req.body.length||!['application/pdf','image/png','image/jpeg'].includes(mimeType))throw error('Selecciona un PDF, PNG o JPG de hasta 8 MB.',422);
    let fileName;try{fileName=decodeURIComponent(req.get('x-file-name')||'documento');}catch{throw error('Nombre de archivo inválido.',422);}
    const data=await upstream('/manual-uploads',{method:'POST',body:JSON.stringify({companyId:company(),isTest,actor:req.ticketsUser.email,source:'crm',fileName:fileName.slice(0,200),subject:'Carga manual desde CRM',mimeType,base64:req.body.toString('base64')})});
    res.status(202).json(data);
  }));
  router.get('/', wrap(async (req, res) => {
    const isTest=testMode(req),params = new URLSearchParams({ companyId: company(), isTest: String(isTest) });
    const [cases, inbox, excel] = await Promise.all([upstream('/cases?' + params), upstream('/inbox?' + params),upstream('/excel/status?'+params)]);
    res.json({ isTest,excel,originalsTotal:inbox.data.length,data: cases.data, inbox: inbox.data.filter(r => r.status !== 'EXTRAIDO') });
  }));
  router.get('/export.xlsx',wrap(async(req,res)=>{
    const isTest=testMode(req),params=new URLSearchParams({companyId:company(),isTest:String(isTest)});
    const r=await fetchImpl('http://davofrio-admin-documentos:3080/excel/download?'+params,{signal:AbortSignal.timeout(30000),headers:{'x-admin-secret':getSecret()}});
    if(!r.ok||!String(r.headers.get('content-type')).startsWith('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))throw error('No se pudo generar el Excel de comprobación.',503);
    const bytes=Buffer.from(await r.arrayBuffer());
    if(bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)throw error('No se pudo generar el Excel de comprobación.',503);
    res.set('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.set('Content-Disposition','attachment; filename="Comprobacion_compras_'+(isTest?'PRUEBA':'REAL')+'.xlsx"');res.set('X-Content-Type-Options','nosniff');res.send(bytes);
  }));
  router.get('/attachments/:id', wrap(async (req, res) => {
    if (!uuid.test(req.params.id)) throw error('Adjunto no encontrado.', 404);
    const a = await upstream('/attachments/' + req.params.id);
    if (a.companyId !== company().toUpperCase() || a.isTest !== testMode(req) || !['application/pdf', 'image/png', 'image/jpeg'].includes(a.mimeType)) throw error('Adjunto no encontrado.', 404);
    res.set('Content-Type', a.mimeType);res.set('Content-Disposition', 'inline');res.set('X-Content-Type-Options', 'nosniff');res.send(Buffer.from(a.base64, 'base64'));
  }));
  router.get('/:id', wrap(async (req, res) => {
    const isTest=testMode(req),data = await scopedDetail(req.params.id,isTest);
    const linked = await Promise.all((data.details.deliveryIds || data.details.invoiceIds || []).map(id => scopedDetail(id,isTest)));
    res.json({ data, linked });
  }));
  router.post('/:id/approve', wrap(async (req, res) => {
    if(testMode(req))throw error('Los documentos de prueba no se aprueban ni contabilizan.',409);
    if (!req.is('application/json') || !/^[a-f0-9]{64}$/.test(req.body?.expectedSignature || '')) throw error('Actualiza el expediente antes de aprobar.', 422);
    await scopedDetail(req.params.id);
    await upstream('/cases/' + req.params.id + '/approve', { method: 'POST', body: JSON.stringify({ actor: req.ticketsUser.email, expectedSignature: req.body.expectedSignature }) });
    res.json({ ok: true, data: await scopedDetail(req.params.id) });
  }));
  router.post('/:id/simulate-approval',wrap(async(req,res)=>{
    if(!testMode(req))throw error('Esta acción solo está disponible en Pruebas.',409);
    if(!req.is('application/json')||!/^[a-f0-9]{64}$/.test(req.body?.expectedSignature||''))throw error('Actualiza el expediente antes de simular.',422);
    await scopedDetail(req.params.id,true);
    await upstream('/cases/'+req.params.id+'/simulate-approval',{method:'POST',body:JSON.stringify({actor:req.ticketsUser.email,expectedSignature:req.body.expectedSignature})});
    res.json({ok:true,simulationOnly:true,accountingExecuted:false,data:await scopedDetail(req.params.id,true)});
  }));
  return router;
}
export const purchaseDocumentsRouter = createPurchaseDocumentsRouter();
