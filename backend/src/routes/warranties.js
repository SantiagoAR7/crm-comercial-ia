import { Router } from 'express';
import { requireN8nWebhookAuth } from '../services/webhook-auth.js';
import { recordWarrantyEvents, warrantyCases } from '../services/warranty-store.js';
import { warrantySyncStatus } from '../services/warranty-sync.js';

export const warrantyIntegrationRouter=Router();
warrantyIntegrationRouter.post('/events',requireN8nWebhookAuth,async(req,res,next)=>{
  try { const result=await recordWarrantyEvents([req.body]); res.status(200).json({ok:true,...result}); }
  catch(e) { if(/inválid|no permitido|Falta|conflicto/.test(e.message))return res.status(400).json({error:e.message}); next(e); }
});
export const warrantiesRouter=Router();
warrantiesRouter.get('/',async(req,res,next)=>{
  try {
    const all=await warrantyCases(); const search=String(req.query.search || '').trim().toLowerCase();
    const data=all.filter(c=>(!search || [c.context.NROT,c.context.ClienteOT,c.context.RazonSocial,c.context.NombreActivo,...c.events.map(e=>e.destination)].join(' ').toLowerCase().includes(search)) && (!req.query.status || c.events.some(e=>e.status===req.query.status)));
    const events=all.flatMap(c=>c.events);
    res.json({data,sync:warrantySyncStatus(),summary:{total:all.length,email:events.filter(e=>e.channel==='email' && e.status==='accepted').length,whatsapp:events.filter(e=>e.channel==='whatsapp' && e.status==='accepted').length,duplicates:events.filter(e=>e.status==='duplicate').length,errors:events.filter(e=>e.status==='failed').length}});
  }catch(e){next(e);}
});
