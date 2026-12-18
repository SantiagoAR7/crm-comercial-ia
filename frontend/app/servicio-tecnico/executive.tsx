import Link from 'next/link';
import {createHmac} from 'node:crypto';
import type {Row} from './daily-data';

type Entry={fecha:string,total:number,k?:number,n?:number};
type Report={today:string,backlog:{num:string,fecha:string,dias:number,estado:string,sin:number,piezas:number}[],sales:Entry[],quotes:Entry[],flow:{mes:string,k:number,n:number}[],plans:{n:number}[],visits:{n:number}[],waiting:{n:number}[],bill:number,overdue:number};
export async function report():Promise<Report>{
 const t=String(Date.now()),key=process.env.SERVICE_DELIVERY_SECRET;
 if(!key)throw Error();
 const url=new URL('/api/service-expertis/direccion',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(25000),headers:{'x-service-time':t,'x-service-signature':createHmac('sha256',key).update('executive:'+t).digest('hex')}});
 if(!res.ok)throw Error();
 return res.json()
}
const card='daily-card space-y-4';
const grid='grid gap-4 xl:grid-cols-2';
const palette=['#174ab4','#0b9384','#8753ce','#dd8522','#da4f74','#487998','#465376','#65933d','#96543c'];
const fmt=(v:number)=>v.toLocaleString('es-ES',{maximumFractionDigits:1});
const euro=(v:number)=>v.toLocaleString('es-ES',{style:'currency',currency:'EUR'});
const day=(s:string)=>s.split('-').reverse().join('/');
const url=(v:string)=>'/servicio-tecnico?vista='+v;
const team=new Set('AMG AOB DJA ETN FLS GMP HGR JEM JHH JMM JMS LOM MKK OVV RPB XRR'.split(' '));
function Trend({months,series,labels,money=false}:{months:string[],series:number[][],labels:string[],money?:boolean}){
 const low=Math.min(0,...series.flat()),high=Math.max(1,...series.flat());
 const y=(n:number)=>178-(n-low)*158/(high-low);
 const x=(i:number)=>70+i*48;
 return <><div className="flex flex-wrap gap-3 text-xs font-semibold">{labels.map((l,i)=><span key={l} style={{color:palette[i]}}>● {l}</span>)}</div>
 <div className="overflow-x-auto"><svg viewBox="0 0 635 212" className="w-full min-w-[510px]" role="img" aria-label={labels.join(', ')}>
 {[0,1,2,3,4].map(i=>{const n=low+(high-low)*i/4;return <g key={i}><line x1="64" x2="610" y1={y(n)} y2={y(n)} stroke="#dbe5ef"/><text x="58" y={y(n)+4} fontSize="11" fill="#52647c" textAnchor="end">{money?fmt(n/1000)+'k':fmt(n)}</text></g>})}
 {months.map((m,i)=><text key={m} x={x(i)} y="201" fontSize="11" fill="#52647c" textAnchor="middle">{m.slice(5)}/{m.slice(2,4)}</text>)}
 {series.map((a,j)=><g key={j} stroke={palette[j]}><polyline points={a.map((n,i)=>x(i)+','+y(n)).join(' ')} strokeWidth="2.8" fill="none"/>{a.map((n,i)=><circle key={i} cx={x(i)} cy={y(n)} r="4" fill="white" strokeWidth="2"><title>{months[i]} · {labels[j]} · {money?euro(n):n}</title></circle>)}</g>)}</svg></div>
 <details><summary className="font-semibold text-blue-900">Ver cifras mensuales</summary><div className="overflow-auto"><table className="w-full text-right text-sm [&_td]:py-2"><thead><tr><th>Mes</th>{labels.map(l=><th key={l}>{l}</th>)}</tr></thead><tbody>{months.map((m,i)=><tr key={m}><td>{m}</td>{series.map((a,j)=><td key={j}>{money?euro(a[i]):a[i]}</td>)}</tr>)}</tbody></table></div></details></>
}
export function Performance({all,work,start,end}:{all:Row[],work:Row[],start:string,end:string}){
 const logs=work.filter(r=>team.has(String(r.operario).toUpperCase()));
 const people=new Set(logs.map(r=>String(r.operario).toUpperCase())).size;
 const jobs=new Set(logs.map(r=>String(r.operario).toUpperCase()+'|'+r.num)).size;
 const hours=logs.reduce((s,r)=>s+(Number(r.unidad)===1?Number(r.tiempo||0):0),0);
 const types=new Map<string,number>();
 for(const r of all){const k=r.tipo||'Otros';types.set(k,(types.get(k)||0)+1)}
 let offset=0;
 const groups=Array.from(types).sort((a,b)=>b[1]-a[1]).map(([k,n],i)=>{
 const from=offset;offset+=100*n/all.length;return {k,n,color:palette[i%palette.length],from,to:offset}
 });
 const live=all.filter(r=>!['ANU','BO'].includes(r.codigo));
 const solved=live.filter(r=>['CE','TER','TRE','FAC','FACC','FRDO','PREFAC'].includes(r.codigo)).length;
 return <div className={grid}><section className={card}><h3>Distribución de solicitudes</h3>
 <div className="flex flex-wrap items-center justify-around gap-5"><div className="grid h-40 w-40 place-items-center rounded-full" style={{background:groups.length?'conic-gradient('+groups.map(g=>g.color+' '+g.from+'% '+g.to+'%').join(',')+')':'#edf2f7'}}><strong className="grid h-28 w-28 place-items-center rounded-full bg-white text-xl">{all.length} OT</strong></div>
 <div className="grow space-y-2 text-sm">{groups.map(g=><div key={g.k} className="flex justify-between gap-3"><span><span style={{color:g.color}}>● </span>{g.k}</span><b>{g.n} · {fmt(g.to-g.from)} %</b></div>)}</div></div>
 <p>Resolución de solicitudes · <b>{live.length?fmt(solved*100/live.length)+' %':'—'}</b></p><p className="text-xs text-slate-600">{solved} de {live.length} OT recibidas ya están terminadas, cerradas o en facturación. Se excluyen anuladas y borradas.</p></section>
 <section className={card}><h3>Rendimiento del equipo</h3><div className="grid grid-cols-2 gap-3">{[['Técnicos activos',people],['Intervenciones por técnico',people?fmt(jobs/people):'—'],['Horas registradas',fmt(hours)],['Horas por intervención',jobs?fmt(hours/jobs):'—']].map(([k,v])=><div className="rounded-xl bg-slate-50 p-4" key={k}><span className="text-sm">{k}</span><b className="block text-2xl text-blue-950">{v}</b></div>)}</div>
 <p className="text-xs text-slate-600">Plantilla de campo · {jobs} intervenciones. Se cuenta una por técnico y OT con trabajo en el periodo.</p>
 <Link className="inline-block font-semibold text-blue-800" href={url('tecnicos&desde='+start+'&hasta='+end)}>Consultar técnicos ↗</Link></section></div>
}
export function Executive({data:d,filter,page}:{data:Report,filter:string,page:number}){
 const year=Number(d.today.slice(0,4)),month=Number(d.today.slice(5,7));
 const months=Array.from({length:12},(_,i)=>new Date(Date.UTC(year,month-12+i,1)).toISOString().slice(0,7));
 const sum=(a:Entry[],m:string,k?:number)=>a.reduce((s,r)=>s+(r.fecha.startsWith(m)&&(!k||r.k===k)?Math.round(r.total*100):0),0)/100;
 const revenue=months.map(m=>sum(d.sales,m));
 const prior=months.map(m=>{const prev=(Number(m.slice(0,4))-1)+m.slice(4);return sum(d.sales.filter(r=>m!==months[11]||r.fecha.slice(8)<=d.today.slice(8)),prev)});
 const b=d.backlog,ages=[0,3,8,16,31].map((n,i)=>b.filter(r=>r.dias>=n&&r.dias<([3,8,16,31,Infinity][i])));
 const categories=['0–2 días','3–7 días','8–15 días','16–30 días','Más de 30 días'];
 const sets=[b.filter(r=>r.sin),b.filter(r=>r.piezas),...ages];
 const links:[string,number,string][]=[
 ['Sin técnico identificado',sets[0].length,'panel&alerta=0#detalle'],
 ['Gestión de piezas',sets[1].length,'panel&alerta=1#detalle'],
 ['OT en PPTO durante 7 días o más',d.waiting[0].n,'presupuestos&lista=sin'],
 ['Planes que vencen en 30 días',d.plans[0].n,'contratos&grupo=Vencen+en+30+días'],
 ['Revisiones vencidas',d.visits[0].n,'preventivos&grupo=Vencidas'],
 ['OT por facturar',d.bill,'facturacion&lista=pendiente'],
 ['Facturas vencidas',d.overdue,'facturacion&lista=vencidas']];
 const selected=/^[0-6]$/.test(filter)?sets[+filter]:null;
 const offers=d.quotes.filter(q=>q.k===1&&q.fecha.startsWith(String(year)));
 return <><header><h2 className="text-xl font-bold">Situación actual · {day(d.today)}</h2><p className="text-sm text-slate-600">Los filtros de arriba solo afectan al resumen del periodo. Estas alertas muestran la situación actual.</p></header>
 <div className="grid gap-3 md:grid-cols-3">
 <a className={card} href="#edad">OT pendientes acumuladas<b className="block text-2xl">{b.length}</b></a>
 <Link prefetch={false} className={card} href={url('facturacion&lista=facturas&mes='+d.today.slice(5,7))}>Facturado este mes · IVA incluido<b className="block text-2xl">{euro(revenue[11])}</b><small>Mismo periodo del año anterior · {euro(prior[11])}</small></Link>
 <Link prefetch={false} className={card} href={url('presupuestos&lista=curso')}>Presupuestos en curso · {year}<b className="block text-2xl">{offers.reduce((s,r)=>s+(r.n||0),0)}</b><small>{euro(sum(offers,String(year)))} sin IVA</small></Link></div>
 <div className={grid}><section className={card} id="edad"><h3>Antigüedad de las OT pendientes</h3>
 {ages.map((a,i)=><Link prefetch={false} key={i} className="block space-y-1" href={url('panel&alerta='+(i+2)+'#detalle')}><span className="flex justify-between text-sm"><span>{categories[i]}</span><b>{a.length} OT</b></span><span className="block rounded-full bg-slate-100"><span className="block h-3 rounded-full" style={{background:['#059669','#eab308','#ea850c','#e44545','#aa1835'][i],width:100*a.length/Math.max(1,b.length)+'%'}}/></span></Link>)}
 <p className="text-xs text-slate-600">Desde la solicitud, todos los años. Se excluyen las OT borradas, anuladas, terminadas, cerradas o en facturación.</p></section>
 <section className={card}><h3>Centro de alertas</h3>{links.map(([k,n,v])=><Link key={k} prefetch={false} className="flex justify-between gap-2 text-sm text-blue-950 hover:text-blue-600" href={url(v)}><span>{k}</span><b>{n} ↗</b></Link>)}
 <p className="text-xs text-slate-600">Presupuestos y facturación · {year}. PPTO indica el estado de la OT. No se comprueba el correo del cliente.</p></section></div>
 {selected&&<section id="detalle" className={card}><h3>{+filter<2?links[+filter][0]:categories[+filter-2]} · {selected.length} OT</h3>
 {selected.slice(page*20,page*20+20).map(r=><Link key={r.num} prefetch={false} className="flex flex-wrap justify-between gap-2 text-sm" href={url('expertis&ot='+encodeURIComponent(r.num))}><b>{r.num} ↗</b><span>{r.estado}</span><span>{day(r.fecha)} · {r.dias} días</span></Link>)}
 {[-1,1].filter(s=>page+s>=0&&(page+s)*20<selected.length).map(s=><Link className="mr-4 text-blue-800" key={s} href={url('panel&alerta='+filter+'&pg='+(page+s)+'#detalle')}>{s<0?'Anterior':'Siguiente'}</Link>)}<Link href={url('panel#edad')}>Cerrar detalle</Link></section>}
 <h2 className="text-xl font-bold">Últimos 12 meses · mes actual en curso</h2>
 <section className={card}><h3>Evolución del servicio</h3><Trend months={months} labels={['Recibidas','Realizadas','Cerradas']} series={[0,1,2].map(k=>months.map(m=>d.flow.find(r=>r.k===k&&r.mes===m)?.n||0))}/></section>
 <div className={grid}><section className={card}><h3>Facturación en euros · IVA incluido</h3><Trend money months={months} labels={['Facturación','Año anterior']} series={[revenue,prior]}/></section>
 <section className={card}><h3>Presupuestos en euros · sin IVA</h3><Trend money months={months} labels={['Aceptados','En curso']} series={[2,1].map(k=>months.map(m=>sum(d.quotes,m,k)))}/><p className="text-xs">Estado actual de la última revisión por número y cliente de cada año, agrupada por mes de oferta.</p></section></div></>
}
