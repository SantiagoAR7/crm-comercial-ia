import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';
import {invoices,orders} from './service-billing.js';

const sql={
 flow:`with events as (
 select IDOT,FechaSolicitud d,0 k from tbMntoOT where FechaSolicitud>=@since
 union all select IDOT,FechaEstado,case when IDEstadoOT='CE' then 2 else 1 end
 from tbCBTHistoricoEstadoOT where FechaEstado>=@since and IDEstadoOT in ('CE','TER','TRE') and isnull(IDEstadoOTOrigen,'')<>IDEstadoOT)
 select convert(char(7),d,126) mes,k,count(distinct IDOT) n from events where d<dateadd(day,1,@today) group by convert(char(7),d,126),k`,
 backlog:`select o.NROT num,convert(char(10),o.FechaSolicitud,23) fecha,datediff(day,o.FechaSolicitud,@today) dias,
 e.DescEstadoOT estado,case when nullif(o.IDOperarioSolicitante,'') is null or o.IDOperarioSolicitante in ('TEC','APH') then 1 else 0 end sin,
 case when o.IDEstadoOT in ('PR','EM','PT') then 1 else 0 end piezas
 from tbMntoOT o left join tbMntoOTEstado e on e.IDEstadoOT=o.IDEstadoOT
 where o.IDEstadoOT not in ('BO','ANU','CE','TER','TRE','FAC','FACC','FRDO','PREFAC')
 and o.FechaSolicitud<dateadd(day,1,@today) order by o.FechaSolicitud`,
 sales:`select convert(char(10),FechaFactura,23) fecha,sum(ImpTotal) total
 from tbFacturaVentaCabecera where IDMoneda='EUR' and FechaFactura>=@since and FechaFactura<dateadd(day,1,@today)
 group by convert(char(10),FechaFactura,23)`,
 quotes:`with q as (select FechaOferta,IDEstadoOferta,ImpOfertaVentaA,
 row_number() over(partition by year(FechaOferta),NumOferta,IDCliente,case when nullif(NumOferta,'') is null or nullif(IDCliente,'') is null then IDOfertaComercial end order by RevOferta desc,IDOfertaComercial desc) rn
 from tbOfertaComercialCabecera where FechaOferta>=datefromparts(year(@since),1,1))
 select convert(char(10),FechaOferta,23) fecha,case when IDEstadoOferta=1 then 1 else 2 end k,count(*) n,sum(ImpOfertaVentaA) total
 from q where rn=1 and IDEstadoOferta in (1,2,7) and FechaOferta<dateadd(day,1,@today)
 group by convert(char(10),FechaOferta,23),case when IDEstadoOferta=1 then 1 else 2 end`,
 plans:`select count(*) n from tbCBTRevisionActivo where Baja=0 and FechaInicioContrato>='19000101' and FechaInicioContrato<=@today and FechaFinContrato>=@today and FechaFinContrato<dateadd(day,31,@today)`,
 visits:`select count(*) n from tbCBTRevisionActivo r join tbCBTRevisionActivoLinea l on l.IDRevisionActivo=r.IDActivoLinea and l.IDActivo=r.IDActivo
 left join tbMntoOT o on o.IDOT=l.IDOT where r.Baja=0 and r.FechaInicioContrato>='19000101' and r.FechaInicioContrato<=@today and r.FechaFinContrato>=@today and l.FechaInicio>=r.FechaInicioContrato and l.FechaInicio<@today and isnull(o.IDEstadoOT,'') not in ('CE','TRE','TER','ANU')`,
 waiting:`select count(*) n from tbMntoOT o cross apply(select max(FechaEstado) d from tbCBTHistoricoEstadoOT h where h.IDOT=o.IDOT and h.IDEstadoOT='PPTO' and isnull(h.IDEstadoOTOrigen,'')<>'PPTO') a where o.IDEstadoOT='PPTO' and year(a.d)=year(@today) and year(o.FechaModificacionAudi)>=year(@today) and datediff(day,a.d,@today)>=7`
};
async function snapshot(today){
 const y=Number(today.slice(0,4));
 const data={};
 const keys=Object.keys(sql);
 async function worker(){
 while(keys.length){
 const k=keys.shift();
 data[k]=await biQuery('use xDavofrio;declare @today date=convert(date,@day,23), @since date=datefromparts(@y-2,1,1); '+sql[k],{day:today,y});
 }}
 await Promise.all([worker(),worker(),worker(),biQuery(invoices,{y}).then(a=>data.overdue=a.filter(r=>r.cuotas&&!r.dudosas&&Math.abs(r.previsto-r.total)<=.02&&r.abiertas&&r.compensadas!==r.abiertas&&r.saldo>0&&r.vencido>0).length),biQuery(orders,{y}).then(a=>data.bill=a.filter(r=>r.facturable).length)]);
 return {...data,today};
}
let cache,until=0,day;
export async function executive(req,res){
 res.set('Cache-Control','private, no-store');
 const t=req.get('x-service-time')||'',sig=req.get('x-service-signature')||'',key=process.env.SERVICE_DELIVERY_SECRET;
 if(!key||key.length<32||!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>60000||!/^([a-f0-9]{64})$/.test(sig)||!timingSafeEqual(createHmac('sha256',key).update('executive:'+t).digest(),Buffer.from(sig,'hex')))return res.sendStatus(401);
 try{
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
 if(!cache||Date.now()>until||day!==today){
 day=today;until=Date.now()+60000;
 cache=snapshot(today).catch(e=>{until=0;throw e});
 }
 res.json(await cache)
 }catch(e){console.error('Panel SAT',e.code);res.sendStatus(503)}
}
