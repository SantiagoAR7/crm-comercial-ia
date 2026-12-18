import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';

const offers=`USE xDavofrio;
SELECT f.IDOfertaComercial id,f.NumOferta num,f.RevOferta rev,CONVERT(char(10),f.FechaOferta,23) fecha,
CONVERT(char(10),f.FechaValidez,23) vence,CONVERT(char(10),f.FechaEstado,23) cambio,
COALESCE(NULLIF(c.RazonSocial,''),c.DescCliente,f.IDCliente) cliente,f.IDCliente codigo,
LEFT(f.DescOfertaComercial,200) detalle,f.IDEstadoOferta estado,e.DescEstado etiqueta,
f.ImpOfertaVentaA importe,o.NROT ot,o.IDEstadoOT situacion
FROM tbOfertaComercialCabecera f LEFT JOIN tbOfertaComercialEstado e ON e.IDEstado=f.IDEstadoOferta
LEFT JOIN tbMaestroCliente c ON c.IDCliente=f.IDCliente LEFT JOIN tbMntoOT o ON o.IDOT=f.IDOT
WHERE f.FechaOferta>=DATEFROMPARTS(@y,1,1) AND f.FechaOferta<DATEFROMPARTS(@y+1,1,1)
ORDER BY f.FechaOferta DESC,f.IDOfertaComercial DESC`;
const orders=`USE xDavofrio;
SELECT o.IDOT id,o.NROT num,o.IDEstadoOT estado,LEFT(o.DescOT,180) detalle,
COALESCE(NULLIF(c.RazonSocial,''),c.DescCliente,o.IDCliente) cliente,
CONVERT(char(10),COALESCE(h.fecha,o.FechaModificacionAudi),23) fecha,CONVERT(char(10),h.fecha,23) entrada,
CONVERT(char(10),h.inicio,23) inicio,
CONVERT(char(10),DATEADD(month,2,h.inicio),23) final,
CASE WHEN c.Activo=1 AND c.Bloqueado=0 AND c.OmitirNotificaciones=0 AND c.IDCliente<>@excluded AND a.IDCliente=c.IDCliente
AND CONCAT(o.DescOT,' ',o.DescProblema,' ',c.DescCliente,' ',a.DescActivo) NOT LIKE '%PRUEBA%'
THEN CASE WHEN o.IDActivoPersonaContacto IS NULL THEN a.EmailActivo WHEN p.Notificacion=1 THEN p.Email END END contacto
FROM tbMntoOT o LEFT JOIN tbMaestroCliente c ON c.IDCliente=o.IDCliente
LEFT JOIN tbMaestroActivo a ON a.IDActivo=o.IDActivo
LEFT JOIN tbCBTActivoPersonaContacto p ON p.IDActivo=o.IDActivo AND p.IDActivoPersonaContacto=o.IDActivoPersonaContacto
OUTER APPLY (SELECT MAX(CASE WHEN t.IDEstadoOT=z.IDEstadoOT THEN t.FechaEstado END) fecha,
 MAX(CASE WHEN t.IDEstadoOT='PPTO' THEN t.FechaEstado END) inicio FROM tbCBTHistoricoEstadoOT t JOIN tbMntoOT z ON z.IDOT=t.IDOT
 WHERE t.IDOT=o.IDOT AND ISNULL(t.IDEstadoOTOrigen,'')<>t.IDEstadoOT) h
WHERE o.IDEstadoOT IN ('PTO','PPTO','PTOA') AND o.FechaModificacionAudi>=DATEFROMPARTS(@y,1,1)
AND COALESCE(h.fecha,o.FechaModificacionAudi)>=DATEFROMPARTS(@y,1,1)
AND COALESCE(h.fecha,o.FechaModificacionAudi)<DATEFROMPARTS(@y+1,1,1)
ORDER BY fecha DESC,o.IDOT DESC`;
const detail=`USE xDavofrio;
SELECT d.IDLineaOfertaDetalle id,d.DescDetalle concepto,d.QEstimadaConsumo cantidad,d.PrecioVentaA precio,
d.ImpOfertaVentaA base,i.ImpIVA iva,i.ImpOfertaVentaIVA total
FROM tbOfertaComercialDetalle d LEFT JOIN vFrmMntoOfertaComercialIVA i ON i.IDLineaOfertaDetalle=d.IDLineaOfertaDetalle
WHERE d.IDOfertaComercial=@id ORDER BY d.OrdenManual,d.IDLineaOfertaDetalle`;
async function tracking(){
 try{
 if(!process.env.SOCIAL_N8N_API_URL||!process.env.QUOTE_WORKFLOW_ID)return null;
 const url=process.env.SOCIAL_N8N_API_URL+'/workflows/'+encodeURIComponent(process.env.QUOTE_WORKFLOW_ID);
 const r=await fetch(url,{headers:{'X-N8N-API-KEY':process.env.SOCIAL_N8N_API_KEY},signal:AbortSignal.timeout(5000)});
 if(!r.ok)return null;
 const w=await r.json();
 return {active:w.active,log:w.staticData?.global?.delivery||{}};
 }catch{return null}
}
const cache=new Map();
export async function quotes(req,res){
 res.set('Cache-Control','private, no-store');
 const y=Number(req.query.year),id=Number(req.query.id||0),time=req.get('x-service-time')||'',mac=req.get('x-service-signature')||'',secret=process.env.SERVICE_DELIVERY_SECRET;
 if(!secret||secret.length<32||!Number.isSafeInteger(id)||id<0||id>2147483647||!Number.isInteger(y)||y<2000||y>new Date().getFullYear()+1||!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>60000||!/^([a-f0-9]{64})$/.test(mac)||!timingSafeEqual(createHmac('sha256',secret).update('quotes:'+time+':'+y+':'+id).digest(),Buffer.from(mac,'hex')))return res.sendStatus(401);
 try{
 let data=cache.get(y);
 if(!data||data.until<Date.now()){
 const [rows,work,track]=await Promise.all([biQuery(offers,{y}),biQuery(orders,{y,excluded:process.env.QUOTE_EXCLUDED_CLIENT||''}),tracking()]);
 for(const r of work){
 const email=String(r.contacto||'').trim().toLowerCase();delete r.contacto;
 r.apto=!!r.inicio&&(r.inicio>='2026-12-16'||(process.env.QUOTE_LEGACY_IDS||'').split(',').includes(String(r.id)))&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)&&email.length<=254&&!email.includes('..')&&!/@(davofrio\.com|gimanpro\.com|example\.(com|org|net))$/.test(email)&&!/^(no-?reply|prueba|test)@/.test(email);
 r.eventos=Object.entries(track?.log||{}).filter(([k])=>k.startsWith(r.id+':'+r.inicio+':')).map(([k,v])=>({paso:Number(k.split(':')[2]),fecha:v.date,estado:v.status}));
 }
 data={rows,work,active:track?.active??null,until:Date.now()+60000};
 if(cache.size>=3)cache.delete(cache.keys().next().value);cache.set(y,data);
 }
 const lines=id&&data.rows.some(x=>x.id===id)?await biQuery(detail,{id}):[];
 res.json({...data,lines});
 }catch(e){console.error('Consulta presupuestos SAT',e.code);res.sendStatus(503)}
}
