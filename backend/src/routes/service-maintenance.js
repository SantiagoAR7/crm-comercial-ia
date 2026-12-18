import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';
const sql={
 assets:`select a.IDActivo equipo,a.DescActivo activo,a.IDCliente codigo,coalesce(nullif(c.RazonSocial,''),c.DescCliente) cliente,a.PoblacionActivo localidad,a.Ubicacion ubicacion,a.IDMarca marca,a.IDModelo modelo,a.NSerie serie,a.NSerieFabricante fabricante,a.FechaGarantia garantia,a.FechaAlta alta,a.FechaBaja baja,a.Bloqueado bloqueo from tbMaestroActivo a left join tbMaestroCliente c on a.IDCliente=c.IDCliente order by a.FechaAlta desc`,
 plans:`select r.IDActivo equipo,r.IDActivoLinea [plan],h.DescRevision revision,r.FechaInicioContrato inicio,r.FechaFinContrato fin,r.Renovar renovar,r.Baja bajaPlan from tbCBTRevisionActivo r left join tbCBTRevisionCabecera h on h.IDRevision=r.IDRevision order by r.FechaFinContrato desc`,
 visits:`select l.IDRevisionActivo [plan],l.IDActivo equipo,l.FechaInicio fecha,l.Generada generada,o.NROT ot,o.IDEstadoOT estado,op.DescOperario responsable from tbCBTRevisionActivoLinea l left join tbMntoOT o on o.IDOT=l.IDOT left join tbMaestroOperario op on op.IDOperario=o.IDOperarioResponsable order by l.FechaInicio desc`,
 jobs:`select o.IDActivo equipo,o.NROT ot,o.DescOT trabajo,o.FechaSolicitud fecha,o.IDEstadoOT estado,case when o.IDTipoOT in ('1','3','6','7') then 1 else 0 end correctiva,b.baseEUR from tbMntoOT o left join (select IdOT,sum(ImporteA) baseEUR from tbFacturaVentaLinea where IdOT is not null group by IdOT)b on b.IdOT=o.IDOT where o.IDActivo is not null order by o.FechaSolicitud desc`,
 gases:`select o.IDActivo equipo,f.IDCliente codigo,coalesce(nullif(c.RazonSocial,''),c.DescCliente) cliente,f.NFactura factura,f.FechaFactura fecha,upper(l.IDArticulo) articulo,l.DescArticulo concepto,l.Cantidad cantidad,l.IDUdMedida unidad,l.ImporteA baseEUR,o.NROT ot from tbFacturaVentaLinea l join tbFacturaVentaCabecera f on f.IDFactura=l.IDFactura left join tbMaestroCliente c on c.IDCliente=f.IDCliente left join tbMntoOT o on o.IDOT=l.IdOT where l.IDArticulo like 'REF-%' order by f.FechaFactura desc`
};
const date=d=>d.toISOString().slice(0,10);
let cache,until=0;
async function snapshot(){
 const entries=await Promise.all(Object.entries(sql).map(async ([k,s])=>{
 const rows=await biQuery('use xDavofrio;'+s);
 for(const r of rows)for(const [key,v] of Object.entries(r))if(v instanceof Date)r[key]=v.getUTCFullYear()<1900?null:date(v);
 return [k,rows];
 }));
 return Object.fromEntries(entries);
}
const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export async function maintenance(req,res){
 res.set('Cache-Control','private, no-store');
 const t=req.get('x-service-time')||'',sig=req.get('x-service-signature')||'',key=process.env.SERVICE_DELIVERY_SECRET,q=req.query.q;
 if(!key||key.length<32||typeof q!=='string'||q.length>1500||!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>60000||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(createHmac('sha256',key).update('maintenance:'+t+':'+q).digest(),Buffer.from(sig,'hex')))return res.sendStatus(401);
 try{
 const {view,search,filter,page,asset,month}=JSON.parse(q);
 if(view==='gasLedger'){
 const y=Number(month);
 if(!Number.isInteger(y)||y<1900||y>2100)return res.sendStatus(400);
 const rows=await biQuery(`use xDavofrio;
 select 'Material OT' origen,convert(char(10),m.Fecha,23) fecha,o.NROT ot,o.IDActivo equipo,
 coalesce(nullif(c.RazonSocial,''),c.DescCliente,o.IDCliente) cliente,p.DescOperario tecnico,
 upper(m.IDArticulo) articulo,m.DescArticulo concepto,m.QConsumida cantidad,u.DescUdMedida unidad,
 m.NFactura factura,cast(null as decimal(18,2)) baseEUR
 from vFrmMntoOTPartesTrabajoMateriales m join tbMntoOT o on o.IDOT=m.IDOT
 left join tbMaestroCliente c on c.IDCliente=o.IDCliente left join tbMaestroOperario p on p.IDOperario=m.IDOperario
 left join tbMaestroUdMedida u on u.IDUdMedida=m.IDUdMedida
 where m.IDArticulo like 'REF-%' and m.Fecha>=datefromparts(@y,1,1) and m.Fecha<datefromparts(@y+1,1,1)
 union all
 select 'Factura',convert(char(10),f.FechaFactura,23),o.NROT,o.IDActivo,coalesce(nullif(c.RazonSocial,''),c.DescCliente,f.IDCliente),null,upper(l.IDArticulo),l.DescArticulo,l.Cantidad,u.DescUdMedida,f.NFactura,l.ImporteA
 from tbFacturaVentaLinea l join tbFacturaVentaCabecera f on f.IDFactura=l.IDFactura left join tbMaestroCliente c on c.IDCliente=f.IDCliente left join tbMntoOT o on o.IDOT=l.IdOT left join tbMaestroUdMedida u on u.IDUdMedida=l.IDUdMedida
 where l.IDArticulo like 'REF-%' and f.FechaFactura>=datefromparts(@y,1,1) and f.FechaFactura<datefromparts(@y+1,1,1)
 order by fecha desc,ot,articulo`,{y});
 return res.json({rows})
 }
 if(!cache||until<Date.now()){until=Date.now()+120000;cache=snapshot().catch(e=>{until=0;throw e})}
 const {assets,plans,visits,jobs,gases}=await cache;
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
 const plus=n=>date(new Date(Date.parse(today)+86400000*n));
 const byAsset=new Map(assets.map(a=>[a.equipo,a])),byPlan=new Map(),covered=new Set(),stats=new Map();
 const valid=p=>p&&!p.bajaPlan&&p.inicio&&p.fin&&p.inicio<=p.fin;
 for(const p of plans){
 const live=!!(valid(p)&&p.inicio<=today&&p.fin>=today);
 if(live)covered.add(p.equipo);
 byPlan.set(p.plan,{...p,live,previstas:0,realizadas:0});
 }
 const done=v=>['CE','TER','TRE'].includes(v.estado);
 const scope=(v,p)=>!!(valid(p)&&p.equipo===v.equipo&&v.fecha>=p.inicio&&v.fecha<=p.fin);
 for(const v of visits){const p=byPlan.get(v.plan);if(scope(v,p)){p.previstas++;if(done(v))p.realizadas++}}
 for(const j of jobs){
 const a=stats.get(j.equipo)||{ordenes:0,correctivas:0,baseEUR:0};a.ordenes++;if(j.correctiva&&j.estado!=='ANU')a.correctivas++;a.baseEUR+=Number(j.baseEUR||0);stats.set(j.equipo,a)
 }
 let eligible=0,completed=0;const counts={},rows=[],calendar={},articles={};
 const needle=fold(search);
 function add(r,flags){
 if(asset&&r.equipo!==asset)return;
 if(month&&!(r.fecha||'').startsWith(month))return;
 if(needle&&!fold(Object.values(r).join(' ')).includes(needle))return;
 const tags={Todos:true,...flags};
 for(const [k,b] of Object.entries(tags))counts[k]=(counts[k]||0)+(b?1:0);
 if(filter&&(!Object.hasOwn(tags,filter)||!tags[filter]))return;
 if(view==='preventivos'&&r.vigencia!=='Revisar fechas'&&r.fecha<=today&&r.estado!=='ANU'){eligible++;if(done(r))completed++}
 if(view==='preventivos'&&r.fecha)calendar[r.fecha]=(calendar[r.fecha]||0)+1;
 if(view==='refrigerantes'){const k=r.articulo+' · '+r.unidad;articles[k]=(articles[k]||0)+Number(r.cantidad||0)}
 rows.push(r)
 }
 const client=id=>{const a=byAsset.get(id);return {cliente:a?.cliente,codigo:a?.codigo,activo:a?.activo,localidad:a?.localidad}};
 if(view==='equipos')for(const a of assets){
 const s=stats.get(a.equipo),live=covered.has(a.equipo);
 add({...a,...s,cobertura:live?'Vigente':'Sin plan vigente'},{'Con plan':live,'Sin plan':!live,'En garantía':a.garantia>=today,'Varias correctivas':s?.correctivas>=2,'Con OT':s?.ordenes>0,'Bloqueados':a.bloqueo})
 }
 if(view==='contratos'){
 if(filter==='Sin plan'){for(const a of assets)if(!covered.has(a.equipo))add(a,{'Sin plan':true})}
 else for(const p of byPlan.values()){
 const status=!valid(p)?'Revisar':p.live?'Vigentes':p.fin<today?'Vencidos':'Futuros';
 add({...client(p.equipo),...p,situacion:status},{Vigentes:p.live,Vencidos:status==='Vencidos',Futuros:status==='Futuros',Revisar:!valid(p),'Vencen en 30 días':p.live&&p.fin<=plus(30),'Renovación marcada':p.renovar&&p.live})
 }}
 if(view==='preventivos')for(const v of visits){
 const p=byPlan.get(v.plan),ok=scope(v,p),pending=ok&&!done(v)&&v.estado!=='ANU'&&p.live;
 add({...client(v.equipo),...v,revision:p?.revision,vigencia:!ok?'Revisar fechas':p.live?'Vigente':'Fuera de vigencia'},{Hoy:v.fecha===today,'7 días':v.fecha>=today&&v.fecha<plus(7),'Este mes':v.fecha?.slice(0,7)===today.slice(0,7),Vencidas:pending&&v.fecha<today,'Sin OT':pending&&!v.ot,Programadas:pending&&v.ot,Realizadas:done(v),Anuladas:v.estado==='ANU',Revisar:!ok})
 }
 if(view==='refrigerantes')for(const r of gases)add(r,{'Con OT':r.ot,'Sin OT':!r.ot,Abonos:r.cantidad<0});
 if(view==='contratos'&&filter!=='Sin plan')counts['Sin plan']=assets.filter(a=>!covered.has(a.equipo)&&(!asset||asset===a.equipo)&&(!needle||fold(Object.values(a).join(' ')).includes(needle))).length;
 const history=asset?jobs.filter(j=>j.equipo===asset):[];
 res.json({eligible,completed,counts,total:rows.length,rows:rows.slice(page*25,page*25+25),calendar,articles,history});
 }catch(e){console.error('SAT mantenimiento',e.code);res.sendStatus(503)}
}
