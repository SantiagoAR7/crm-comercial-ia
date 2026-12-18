import {Executive, Performance, report} from './executive';
import {Info} from 'lucide-react';
import Link from 'next/link';
import {load,type Row} from './daily-data';
import {getServiceAccess} from './service-access';
import {madridDate} from './service-refrigerant';

const titles={panel:'Panel de gestión',despacho:'Avisos y agenda',tecnicos:'Actividad por técnico',expertis:'Partes de Expertis'};
const card='daily-card space-y-4';
const btn='inline-block rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50';
const link='rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 font-semibold hover:bg-blue-100';
const date=(s:string)=>s.split('-').reverse().join('/');
const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default async function Daily({view,params:p,children}:{view:keyof typeof titles,params:Record<string,string|undefined>,children?:React.ReactNode}){
 if((await getServiceAccess())?.role!=='admin')return null;
 const base='/servicio-tecnico?vista='+view;
 if(view==="despacho")return <>{children}</>;
 const crm=view!=='panel'&&!!(p.crm||p.fecha||p.tecnico||p.paginaTecnico||p.equipoEstado||p.ot);
 const nav=view==='panel'?null:<nav className="flex flex-wrap gap-2"><Link href={base} className={btn}>{titles[view]}</Link><Link href={base+'&crm=1'} className={btn}>{({despacho:'Gestionar avisos y citas',tecnicos:'Equipo y agenda CRM',expertis:'Consultar OT por número'})[view]}</Link>{view==='expertis'&&<Link className={btn} href="/servicio-tecnico?vista=partes-pendientes">Entregas pendientes</Link>}</nav>;
 if(crm)return <><div className="mb-4">{nav}</div>{children}</>;
 const today=madridDate(),ago=(n:number)=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10);
 const start=p.desde||ago(29),end=p.hasta||today,search=(p.texto||'').trim().slice(0,100),group=p.grupo||'',page=Math.max(0,parseInt(p.pg||'')||0);
 const tech=view==='tecnicos';
 const href=(grupo='',pg=0,desde=start,hasta=end)=>base+'&'+new URLSearchParams({desde,hasta,texto:search,grupo,pg:String(pg)});
 const valid=[start,end].every(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d)))&&start<=end&&Date.parse(end)-Date.parse(start)<=366*86400000;
 const intro={panel:'Fuente · Expertis. Una misma OT puede recibirse en noviembre y cerrarse en diciembre. Cada tarjeta la cuenta en la fecha que corresponde. No sumes las cuatro cifras.',tecnicos:'Asignaciones por fecha de solicitud y trabajo por fecha de intervención. Abre una ficha para consultar el historial.',expertis:'Por última fecha de mano de obra, materiales, gastos, finalización o cierre. Se excluyen las anuladas.'};
 const filters=<div className={card}>
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold tracking-tight text-blue-950">{titles[view]}</h2>
 <div className="flex flex-wrap gap-1">{[['Hoy',today],['7 días',ago(6)],['30 días',ago(29)],['Este mes',today.slice(0,8)+'01']].map(([label,d])=><Link key={label} prefetch={false} className={start===d&&end===today?'rounded-lg bg-blue-950 px-3 py-2 text-sm text-white':link} href={href('',0,d,today)}>{label}</Link>)}<Link className={link} href={base}>Limpiar</Link></div></div>
 <form className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_2fr_auto]"><input type="hidden" name="vista" value={view}/>
 <label>Desde<input type="date" name="desde" required defaultValue={start}/></label>
 <label>Hasta<input type="date" name="hasta" required defaultValue={end}/></label>
 <label>Buscar<input name="texto" defaultValue={search} placeholder="OT, cliente, equipo o técnico"/></label><button>Filtrar</button></form>
 <p className="text-sm text-slate-600">{intro[view]}</p></div>;
 const panel=view==='panel';
 const shift=(n:number)=>new Date(Date.parse(start)+86400000*n).toISOString().slice(0,10);
 const from=valid?shift(-1-(Date.parse(end)-Date.parse(start))/86400000):start;
 const fetchRows=async(kind:string,a=start,b=end)=>(await load(a,b,kind)).filter(r=>!search||fold(Object.values(r).join(' ')).includes(fold(search)));
 const overview=panel&&valid?report().catch(()=>null):null;
 const result=valid?await Promise.all([fetchRows(view==='expertis'?'2':'0'),view==='expertis'?[]:fetchRows('1'),panel?fetchRows('0',from,shift(-1)):[],panel?fetchRows('3'):[],panel?fetchRows('3',from,shift(-1)):[]]).catch(()=>null):null;
 if(!result)return <>{nav}{filters}<p role="alert">{valid?'No se pudo consultar Expertis.':'Comprueba las fechas y selecciona un máximo de un año.'}</p></>;
 const [all,work,previous,events,oldEvents]=result;
 const count=(a:Row[])=>new Set(a.map(r=>r.num)).size;
 const done=(r:Row)=>['CE','TER','TRE','FAC','FACT'].includes(r.codigo)||/^FACTURADO/i.test(r.estado||'');
 const pending=(r:Row)=>!done(r)&&!['ANU','FACT'].includes(r.codigo)&&!/^FACTURADO/i.test(r.estado||'');
 const hours=(a:Row[])=>a.reduce((n,r)=>n+(Number(r.unidad)===1?Number(r.tiempo||0):0),0).toLocaleString('es-ES',{maximumFractionDigits:2});
 const ot=(r:Row)=><Link prefetch={false} className={link} href={'/servicio-tecnico?vista=expertis&ot='+encodeURIComponent(r.num)}>{r.num} ↗</Link>;
 const team=new Map<string,{name:string,jobs:Row[],logs:Row[]}>();
 function append(r:Row,log:boolean){
 const id=String((log?r.operario:r.asignado)||'');
 if(!id&&!log)return;
 const a=team.get(id)||{name:(log?r.tecnico:r.responsable)||id||'Sin identificar',jobs:[],logs:[]};
 if(log)a.logs.push(r);else a.jobs.push(r);
 team.set(id,a)
 }
 if(view!=='expertis')all.forEach(r=>append(r,false));
 work.forEach(r=>append(r,true));
 const people=Array.from(team).sort((a,b)=>count(b[1].logs)-count(a[1].logs));
 if(tech)return <section className="space-y-4">{nav}{filters}
 <div className="grid gap-4 lg:grid-cols-2">{people.map(([id,a])=>{
 const open=a.jobs.filter(pending),active=new Set(a.logs.map(r=>r.fecha)).size;
 return <article className={card} key={id}><h3>{a.name} · {id}{id==='TEC'?' · Cuenta genérica':''}</h3>
 <div className="grid grid-cols-2 gap-2 text-sm">{[['OT asignadas',a.jobs.length],['Pendientes asignadas',open.length],['OT con trabajo',count(a.logs)],['Horas registradas',hours(a.logs)],['Días con actividad',active],['OT por día activo',active?(count(a.logs)/active).toFixed(1):'—']].map(([k,v])=><div className="rounded-xl bg-slate-50 p-3" key={k}>{k}<b className="block text-xl text-blue-950">{v}</b></div>)}</div>
 <div className="flex flex-wrap gap-2">{['Asignaciones','Historial de trabajo'].map((label,i)=>{
 const key=String(i)+'-'+id;
 const selected=p.ficha===key;
 const target=(pg:number)=>href('',pg)+'&ficha='+encodeURIComponent(key);
 const entries=i?a.logs:a.jobs;
 return <div className={selected?'w-full space-y-3':''} key={label}>
 <Link prefetch={false} scroll={false} aria-expanded={selected} className={link} href={selected?href():target(0)}>{label} · {entries.length} {selected?'−':'+'}</Link>
 {selected&&<div className="max-h-96 overflow-auto" key={page}>
 {entries.slice(page*25,page*25+25).map((r,j)=><div className="py-3 text-sm" key={j}>{ot(r)} {date(i?r.fecha:r.solicitud)} · {i?hours([r])+' h':r.estado}<p className="mt-2">{r.cliente} · {r.detalle}</p></div>)}
 {page>0&&<Link prefetch={false} scroll={false} className={btn} href={target(page-1)}>Anterior</Link>}
 {entries.length>(page+1)*25&&<Link prefetch={false} scroll={false} className={btn} href={target(page+1)}>Siguiente</Link>}</div>}</div>
 })}</div></article>
 })}</div>{!people.length&&<p>Sin actividad ni asignaciones identificadas.</p>}</section>;
 if(view==='expertis'){
 const sets:Record<string,Row[]>={'Todos':all,'Con trabajo registrado':all.filter(r=>r.partes),'Revisión sugerida':all.filter(r=>!r.partes),'Con materiales':all.filter(r=>r.materiales),'Con gastos':all.filter(r=>r.gastos),'Por facturar':all.filter(r=>r.facturar)};
 const list=Object.prototype.hasOwnProperty.call(sets,group)?sets[group]:all;
 const columns=['OT y última actividad','Cliente e intervención','Registros del parte','Estado y facturación'];
 return <section className="space-y-4">{nav}{filters}<div className={card}>
 <h3>Control documental</h3><div className="flex flex-wrap gap-2">{Object.entries(sets).map(([k,a])=><Link key={k} prefetch={false} className={(group||'Todos')===k?'rounded-lg bg-blue-950 px-3 py-2 text-sm text-white':btn} href={href(k)}>{k} · {a.length}</Link>)}</div>
 <p className="text-sm text-slate-600">Se sugiere revisar los partes sin mano de obra registrada. Los contadores indican líneas. Abre la OT para consultar observaciones, materiales y gastos.</p>
 <div role="table" aria-label="Partes"><div className="daily-row daily-head" role="row">{columns.map(k=><div key={k} role="columnheader">{k}</div>)}</div>
 {list.slice(page*25,page*25+25).map(r=><div key={r.num} role="row" className="daily-row">{[<>{ot(r)}<small>{date(r.fecha)}</small></>,<><b>{r.cliente}</b><small>{r.detalle}</small></>,<>{r.partes?'Mano de obra · '+r.partes:'Sin mano de obra registrada'}<small>Materiales · {r.materiales} / Gastos · {r.gastos}</small></>,<>{r.estado}{!!r.facturar&&<small>Por facturar</small>}</>].map((v,i)=><div role="cell" key={i}><span className="daily-label">{columns[i]}</span>{v}</div>)}</div>)}</div>
 {!list.length&&<p>Sin partes en este filtro.</p>}
 {page>0&&<Link className={btn} href={href(group,page-1)}>Anterior</Link>} {list.length>(page+1)*25&&<Link className={btn} href={href(group,page+1)}>Siguiente</Link>}</div></section>
 }
 const totals=(a:Row[],e:Row[])=>[count(a),...['T','CE','ANU'].map(k=>count(e.filter(r=>r.evento===k)))];
 const prior=totals(previous,oldEvents);
 const mean=(e:Row[])=>{
 const a=e.filter(r=>r.evento==='CE'&&r.solicitud&&r.fecha>=r.solicitud);
 return a.length?(a.reduce((n,r)=>n+(Date.parse(r.fecha)-Date.parse(r.solicitud))/86400000,0)/a.length).toLocaleString('es-ES',{maximumFractionDigits:1})+' días · '+a.length+' OT':'Sin cierres válidos'
 };
 const data=await overview;
 const labels=[
 ['Recibidas','Fecha de solicitud de la OT.'],
 ['Terminadas o realizadas','Fecha del cambio a Terminada o Realizado (tablet).'],
 ['Cerradas','Fecha del cambio de estado a Cerrada.'],
 ['Anuladas','Fecha del cambio de estado a Anulado.']
 ];
 const span=(a:string,b:string)=>a===b?date(a):date(a)+' – '+date(b);
 const selectedRange=span(start,end),pastRange=span(from,shift(-1));
 return <section className="space-y-5">{nav}{filters}
 <header className="space-y-2"><h2 className="text-lg font-bold text-blue-950">Órdenes de trabajo · Expertis</h2>
 <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-slate-700"><span><b>Periodo seleccionado</b> · {selectedRange}</span><span><b>Periodo anterior</b> · {pastRange}</span></div></header>
 <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-4">{totals(all,events).map((n,i)=>{
 const diff=n-prior[i],title=['Recibidas','Terminadas','Cerradas','Anuladas'][i];
 const positive=i===3?diff<0:diff>0;
 const color=!diff?'text-slate-600':positive?'text-emerald-800':'text-red-800';
 const percent=prior[i]?(Math.abs(diff)*100/prior[i]).toLocaleString('es-ES',{maximumFractionDigits:1})+' %':'';
 return <article key={i} className={'relative rounded-2xl p-5 tabular-nums '+['bg-blue-950 text-white','bg-teal-100 text-teal-950','bg-blue-100 text-blue-950','bg-violet-100 text-violet-950'][i]}>
 <h3 className="pr-7 text-base font-bold">{title}</h3>
 <p className="my-2 text-3xl font-bold">{n} <span className="text-lg">OT</span></p>
 <p className="text-sm">Anterior · {prior[i]} OT</p>
 <p className={'mt-2 text-sm font-bold '+(i===0?(diff>0?'text-emerald-300':diff<0?'text-red-300':'text-white'):color)}>
 {diff===0?'Sin cambios':(diff>0?'↑ ':'↓ ')+percent+(percent?' · ':'')+Math.abs(diff)+' OT '+(diff>0?'más':'menos')}</p>
 <details><summary aria-label={'Cómo se calcula · '+title} className="absolute right-3 top-3 grid h-9 w-9 list-none place-items-center rounded-full hover:bg-black/10 [&::-webkit-details-marker]:hidden"><Info size={18} aria-hidden="true"/></summary>
 <div className="mt-3 space-y-2 text-sm"><p>{labels[i][1]} Cada OT cuenta una vez por indicador y periodo.</p>
 <p>{n} − {prior[i]} = {diff} OT.</p><p>{prior[i]?'El porcentaje se calcula sobre las OT del periodo anterior.':'Sin porcentaje porque el periodo anterior tuvo 0 OT.'}</p></div></details>
 </article>
 })}</div>
 <div className={card}><h3>Tiempo medio desde la solicitud hasta el cierre</h3><strong className="text-xl">{mean(events)}</strong><p>Periodo anterior · {mean(oldEvents)}</p><p className="text-sm">Cada OT se cuenta una vez por indicador. Se usa el último cierre del periodo y los días naturales transcurridos.</p></div>
 <Performance all={all} work={work} start={start} end={end}/>
 {data?<Executive data={data} filter={p.alerta||''} page={page}/>:<p role="alert">No se pudieron cargar las alertas y la evolución anual de Expertis.</p>}</section>
}
