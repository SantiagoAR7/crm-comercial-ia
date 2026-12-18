import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';
const common=`o.NROT num,o.IDOperarioSolicitante asignado,convert(char(10),o.FechaSolicitud,23) solicitud,
 e.DescEstadoOT estado,o.IDEstadoOT codigo,t.DescTipoOT tipo,
 coalesce(nullif(c.RazonSocial,''),c.DescCliente,o.IDCliente) cliente,
 a.PoblacionActivo localidad,o.IDActivo equipo,left(o.DescOT,160) detalle,
 coalesce(op.DescOperario,o.IDOperarioSolicitante) responsable`;
const joins=` left join tbMaestroCliente c on c.IDCliente=o.IDCliente
 left join tbMaestroActivo a on a.IDActivo=o.IDActivo
 left join tbMntoOTEstado e on e.IDEstadoOT=o.IDEstadoOT
 left join tbMntoOTTipo t on t.IDTipoOT=o.IDTipoOT
 left join tbMaestroOperario op on op.IDOperario=o.IDOperarioSolicitante`;
const queries=[
 `use xDavofrio;select ${common},convert(char(10),o.FechaCierre,23) cierre,
 (select count(*) from vFrmMntoOTPartesTrabajoMOD m where m.IDOT=o.IDOT) partes
 from tbMntoOT o ${joins} where o.FechaSolicitud>=convert(date,@start,23) and o.FechaSolicitud<dateadd(day,1,convert(date,@end,23)) order by o.FechaSolicitud desc,o.IDOT desc`,
 `use xDavofrio;select ${common},m.IDOperario operario,emp.DescOperario tecnico,
 convert(char(10),m.Fecha,23) fecha,m.TiempoOperario tiempo,m.UdTiempo unidad
 from vFrmMntoOTPartesTrabajoMOD m join tbMntoOT o on m.IDOT=o.IDOT
 left join tbMaestroOperario emp on emp.IDOperario=m.IDOperario ${joins}
 where m.Fecha>=convert(date,@start,23) and m.Fecha<dateadd(day,1,convert(date,@end,23)) order by m.Fecha desc,m.IDMntoOTControl desc`,
 `use xDavofrio;select ${common},convert(char(10),d.fecha,23) fecha,
 isnull(m.n,0) partes,isnull(mat.n,0) materiales,isnull(g.n,0) gastos,
 case when o.Facturable=1 and o.IDEstadoOT in ('CE','TER','FAC','TRE') and o.EstadoFactura=0 and o.FechaFacturacion is null and isnull(o.DescOT,'') not like '%PRUEBA%' and not exists(select 1 from tbFacturaVentaLinea l where l.IdOT=o.IDOT) then 1 else 0 end facturar
 from tbMntoOT o ${joins}
 left join (select IDOT,count(*) n,max(Fecha) f from vFrmMntoOTPartesTrabajoMOD group by IDOT)m on m.IDOT=o.IDOT
 left join (select IDOT,count(*) n,max(Fecha) f from vFrmMntoOTPartesTrabajoMateriales group by IDOT)mat on mat.IDOT=o.IDOT
 left join (select IDOT,count(*) n,max(Fecha) f from vFrmMntoOTPartesTrabajoGastos group by IDOT)g on g.IDOT=o.IDOT
 cross apply(select max(f) fecha from (values(m.f),(mat.f),(g.f),(o.FechaCierre),(o.FechaFinalizacion))v(f))d
 where o.IDEstadoOT<>'ANU' and (isnull(m.n,0)+isnull(mat.n,0)+isnull(g.n,0)>0 or o.IDEstadoOT in ('CE','TER','TRE','FAC'))
 and d.fecha>=convert(date,@start,23) and d.fecha<dateadd(day,1,convert(date,@end,23)) order by d.fecha desc,o.IDOT desc`,
 `use xDavofrio;select ${common},convert(char(10),max(h.FechaEstado),23) fecha,
 case when h.IDEstadoOT in ('TER','TRE') then 'T' else h.IDEstadoOT end evento
 from tbCBTHistoricoEstadoOT h join tbMntoOT o on o.IDOT=h.IDOT ${joins}
 where h.FechaEstado>=convert(date,@start,23) and h.FechaEstado<dateadd(day,1,convert(date,@end,23))
 and h.IDEstadoOT in ('TER','TRE','CE','ANU') and isnull(h.IDEstadoOTOrigen,'')<>h.IDEstadoOT
 group by o.IDOT,o.NROT,o.IDOperarioSolicitante,o.FechaSolicitud,e.DescEstadoOT,o.IDEstadoOT,t.DescTipoOT,c.RazonSocial,c.DescCliente,o.IDCliente,a.PoblacionActivo,o.IDActivo,o.DescOT,op.DescOperario,case when h.IDEstadoOT in ('TER','TRE') then 'T' else h.IDEstadoOT end`,
 `use xDavofrio;select ${common},convert(char(10),o.FechaRealizacion,23) fecha
 from tbMntoOT o ${joins} where o.FechaRealizacion>=convert(date,@start,23) and o.FechaRealizacion<dateadd(day,1,convert(date,@end,23))
 and o.IDEstadoOT not in ('CE','ANU','TER','TRE','FAC','FACT') and e.DescEstadoOT not like 'FACTURADO%'
 order by o.FechaRealizacion,o.NROT`
];
// Only shared Expertis datasets. Authentication and request validation precede every lookup.
const snapshots=new Map(), pending=new Map();
let bytes=0;
function drop(k){
 const item=snapshots.get(k);
 if(item){bytes-=item.size;snapshots.delete(k)}
}
async function dataset(start,end,kind){
 const k=[kind,start,end].join('/');
 const saved=snapshots.get(k);
 if(saved&&saved.until>Date.now())return saved.body;
 if(pending.has(k))return pending.get(k);
 const job=biQuery(queries[kind],{start,end}).then(rows=>{
   const body=JSON.stringify(rows),size=Buffer.byteLength(body);
   if(size<=6000000){
     drop(k);
     while(bytes+size>24000000||snapshots.size>=32)drop(snapshots.keys().next().value);
     snapshots.set(k,{size,body,until:Date.now()+60000});
     bytes+=size;
   }
   return body;
 }).finally(()=>pending.delete(k));
 pending.set(k,job);
 return job;
}
// Refresh the usual ranges while the office is active. No polling outside active sessions.
let activeUntil=0;
async function warm(){
 if(Date.now()>activeUntil)return;
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
 const ago=n=>new Date(Date.parse(today)-86400000*n).toISOString().slice(0,10);
 const month=today.slice(0,7);
 const last=new Date(Date.parse(month+'-01')+32*86400000);
 last.setUTCDate(0);
 for(const args of [[ago(29),today,'2'],[month+'-01',last.toISOString().slice(0,10),'4'],...[0,1,3].map(k=>[ago(29),today,String(k)]),...[0,3].map(k=>[ago(59),ago(30),String(k)])]){
  if(Date.now()>activeUntil)break;
  try{await dataset(...args)}catch{break}
 }
}
let timer;
function touch(){
 activeUntil=Date.now()+180000;
 if(!timer){
   const schedule=ms=>{timer=setTimeout(async()=>{try{await warm()}finally{if(Date.now()<activeUntil)schedule(15000);else timer=null}},ms);timer.unref()};
   schedule(1500);
 }
}
export async function daily(req,res){
 res.set('Cache-Control','private, no-store');
 const t=req.get('x-service-time')||'',sig=req.get('x-service-signature')||'',key=process.env.SERVICE_DELIVERY_SECRET;
 const {start,end,kind}=req.query;
 if(!key||key.length<32||!['0','1','2','3','4'].includes(kind)||![start,end].every(d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d)))||end<start||Date.parse(end)-Date.parse(start)>366*86400000||!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>60000||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(createHmac('sha256',key).update(['daily',t,start,end,kind].join(':')).digest(),Buffer.from(sig,'hex')))return res.sendStatus(401);
 try{touch();res.type('application/json').send(await dataset(start,end,kind))}
 catch(e){console.error('SAT diario',e.code);res.sendStatus(503)}
}
