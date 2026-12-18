import {Snowflake,ClipboardList,CalendarDays,Droplets,ChevronDown,Search} from 'lucide-react';
import Link from 'next/link';
import {createHmac} from 'node:crypto';
import {getServiceAccess} from './service-access';
import {listRefrigerantWork} from './service-store';
import {formatKilograms,madridDate,leakResults} from './service-refrigerant';
import ExportGas from './maintenance-export';

type Row=Record<string,string|number|boolean|null>;
type Report={counts:Record<string,number>,rows:Row[],history:Row[],total:number,calendar:Record<string,number>,articles:Record<string,number>,eligible:number,completed:number};
const names={equipos:'Equipos por cliente',contratos:'Contratos de mantenimiento',preventivos:'Revisiones preventivas',refrigerantes:'Refrigerantes facturados'};
const hints={
 equipos:'Las correctivas incluyen las OT de reparación y garantía sin anulaciones. El importe suma las líneas de factura asociadas a las OT del activo.',
 contratos:'Se cuenta cada plan de revisión por separado. Un equipo puede tener varios. Las fechas incompletas o incoherentes se muestran en Revisar.',
 preventivos:'Realizadas incluye OT cerradas, terminadas o realizadas en tablet. Vencidas y Sin OT solo incluyen planes vigentes y fechas dentro del contrato.',
 refrigerantes:'Las cantidades son unidades facturadas de artículos REF. Los kilos registrados en partes cerrados se consultan en el CRM.'
};
const box='rounded-2xl border border-slate-200 bg-white p-4 space-y-3';
const btn='inline-block rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50';
const link='inline-flex rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-100';
const fmt=(v:Row[string],k:string)=>typeof v==='boolean'?v?'Sí':'No':k==='baseEUR'?Number(v).toLocaleString('es-ES',{style:'currency',currency:'EUR'}):/^\d{4}-\d\d-\d\d$/.test(String(v))?String(v).split('-').reverse().join('/'):String(v);
const labels:Record<string,string>={activo:'Descripción del equipo',equipo:'Código del equipo',plan:'N.º de plan',alta:'Fecha de alta',baja:'Fecha de baja',inicio:'Inicio del contrato',fin:'Fin del contrato',previstas:'Revisiones previstas',realizadas:'Revisiones realizadas',correctivas:'OT correctivas',generada:'OT generada',unidad:'Código de unidad en Expertis',responsable:'Responsable administrativo de la OT',estado:'Código de estado de la OT',baseEUR:'Facturado sin IVA',fabricante:'Serie fabricante',live:'Vigente',bajaPlan:'Baja del plan',ordenes:'OT',garantia:'Garantía',revision:'Revisión',ubicacion:'Ubicación',codigo:'Código cliente',situacion:'Situación',ot:'OT',correctiva:'Correctiva',renovar:'Renovación marcada'};
async function getReport(q:string):Promise<Report>{
 const t=String(Date.now()),key=process.env.SERVICE_DELIVERY_SECRET;
 if(!key)throw Error();
 const url=new URL('/api/service-expertis/mantenimiento',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 url.searchParams.set('q',q);
 const signature=createHmac('sha256',key).update('maintenance:'+t+':'+q).digest('hex');
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(30000),headers:{'x-service-time':t,'x-service-signature':signature}});
 if(!res.ok)throw Error();
 return res.json();
}
async function Gas({p}:{p:Record<string,string|undefined>}){
 const current=madridDate().slice(0,4),year=Number(p.anio)>=1900&&Number(p.anio)<=+current&&Number.isInteger(Number(p.anio))?String(Number(p.anio)):current;
 const asset=p.activo||'',q=(p.busqueda||'').trim(),month=(p.mes||'').slice(-2);
 const base='/servicio-tecnico?vista=refrigerantes';
 const missing='Sin información';
 const [expert,crm]=await Promise.all([getReport(JSON.stringify({view:'gasLedger',month:year})).catch(()=>null),(async()=>{
 const items:Awaited<ReturnType<typeof listRefrigerantWork>>=[];
 for(;;){const batch=await listRefrigerantWork(+year,items.length);items.push(...batch);if(batch.length<31)return items}
 })().catch(()=>null)]);
 const headers=['Origen','Fecha','Cliente','Equipo','OT','Artículo','Descripción','Operario registrado','Cantidad','Unidad','Factura','Base sin IVA (€)','Carga nominal','Añadido','Recuperado','Control de fugas','Seguimiento','Parte CRM'];
 const kg=(v:number|null)=>v==null?missing:formatKilograms(v);
 const records=[...(expert?.rows||[]).map(r=>[r.origen,r.fecha,r.cliente,r.equipo,r.ot,r.articulo,r.concepto,r.tecnico,r.cantidad,r.unidad,r.factura,r.baseEUR]),
 ...(crm||[]).map(r=>{const w=r.refrigerantWork;return ['Parte CRM',w.performedOn,r.customer,r.equipment,null,w.refrigerant,null,r.technician,null,null,null,null,kg(w.chargeGrams),kg(w.addedGrams),kg(w.recoveredGrams),leakResults[w.leakResult],w.followUp,r.id]})]
 .map(a=>headers.map((_,i)=>a[i]==null||a[i]===''?missing:String(a[i])))
 .filter(a=>(!asset||a[3]===asset)&&(!month||a[1].slice(5,7)===month)&&a.filter(x=>x!==missing).join(' ').toLowerCase().includes(q.toLowerCase()))
 .sort((a,b)=>b[1].localeCompare(a[1]));
 const sources=['Todos','Material OT','Factura','Parte CRM'];
 const group=sources.includes(p.grupo||'')?p.grupo!:'Todos';
 const list=records.filter(a=>group==='Todos'||a[0]===group);
 const page=Math.max(0,Math.min(Math.ceil(list.length/25)-1,parseInt(p.pg||'')||0));
 const href=(grupo:string,pg=0)=>base+'&'+new URLSearchParams({anio:year,activo:asset,busqueda:q,mes:month,grupo,pg:String(pg)});
 const parts=records.filter(a=>a[0]==='Parte CRM');
 const summary=new Map<string,number>();
 for(const a of list)if(a[8]!==missing){const k=[a[0],a[5],a[9]].join(' · ');summary.set(k,(summary.get(k)||0)+Number(a[8]))}
 return <section className="space-y-4"><header className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Droplets className="text-blue-900"/><h2 className="text-2xl font-bold text-blue-950">Refrigerantes · {year}</h2></div>
 {!!list.length&&<ExportGas rows={list} headers={headers}/>}</header>
 {(!expert||!crm)&&<p role="alert">No se pudo consultar {!expert?'Expertis':'el CRM'}. Los resultados son parciales.</p>}
 <form className="daily-card grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-3 lg:grid-cols-[6rem_9rem_minmax(0,1fr)_auto]"><input type="hidden" name="vista" value="refrigerantes"/><input type="hidden" name="activo" value={asset}/>
 <label>Año<input className="h-11 w-full" name="anio" type="number" min="1900" max={current} defaultValue={year} required/></label>
 <label>Mes<select className="h-11 w-full" name="mes" defaultValue={month}><option value="">Todo el año</option>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2020,i,1).toLocaleString('es-ES',{month:'long'})}</option>)}</select></label>
 <label className="col-span-2 lg:col-span-1">Buscar<input className="h-11 w-full" name="busqueda" defaultValue={q} placeholder="Cliente, equipo, gas, técnico u OT"/></label>
 <div className="col-span-2 grid grid-cols-2 gap-2 lg:col-span-1">
 <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 text-sm font-semibold text-white hover:bg-blue-900"><Search size={16} aria-hidden="true"/>Filtrar</button>
 <Link className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-50 px-4 text-sm font-semibold text-blue-900 hover:bg-blue-100" href={base}>Limpiar</Link></div></form>
 {asset&&<p>Equipo · {asset}</p>}
 <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{sources.map((k,i)=>{
 const n=i===0?records.length:records.filter(a=>a[0]===k).length;
 return <Link key={k} prefetch={false} href={href(k)} className={'rounded-xl p-4 '+(group===k?'bg-blue-950 text-white':'bg-white text-blue-950')}>{['Todos los registros','Material en OT','Líneas de factura','Partes con refrigerante'][i]}<b className="block text-lg">{n||'Sin registros'}</b></Link>
 })}</div>
 <div className={box}><p className="text-sm">Expertis registra cantidades en unidades. Una intervención puede aparecer como material y como factura. Se muestran por separado para evitar duplicidades.</p>
 {!parts.length&&<p className="rounded-lg bg-amber-50 p-3 text-sm">{crm?'No hay partes cerrados del CRM para esta selección.':'CRM no disponible.'} Kilos añadidos, recuperados y control de fugas · Sin información.</p>}
 {!!summary.size&&<details><summary className={link}>Cantidades por origen y artículo</summary>{Array.from(summary,([k,v])=><p key={k} className="py-1 text-sm">{k} · <b>{v.toLocaleString('es-ES',{maximumFractionDigits:4})}</b></p>)}</details>}</div>
 <section className={box}><h3 className="font-bold">{list.length} resultados · Abre cada fila para ver el detalle</h3>
 {!list.length&&<Link className={link} href={base}>Volver al registro anual</Link>}
 <div className="hidden grid-cols-5 gap-3 rounded-lg bg-blue-50 p-3 text-sm font-semibold lg:grid">{['Fecha y origen','Cliente y equipo','Refrigerante','Cantidad registrada','OT o factura'].map(h=><span key={h}>{h}</span>)}</div>
 {list.slice(page*25,page*25+25).map((a,i)=><details key={a[1]+a[4]+i} className="rounded-xl p-3 text-sm even:bg-slate-50"><summary className="cursor-pointer"><span className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><b>{fmt(a[1],'')} · {a[0]}</b><span>{a[2]}<small className="block">{a[3]}</small></span><span>{a[5]}<small className="block">{a[6]===missing?'':a[6]}</small></span><span>{a[0]==='Parte CRM'?'Añadido · '+a[13]+' / Recuperado · '+a[14]:a[8]+' '+a[9]}</span><span>{a[0]==='Factura'?a[10]:a[0]==='Parte CRM'?'Parte CRM':a[4]}</span></span></summary>
 <dl className="my-4 grid gap-3 sm:grid-cols-3">{headers.map((h,j)=><div key={h}><dt className="text-xs font-semibold text-slate-500">{h}</dt><dd className="break-words">{a[j]}</dd></div>)}</dl>
 {a[4]!==missing&&<Link className={link} href={'/servicio-tecnico?vista=expertis&ot='+encodeURIComponent(a[4])}>Ver OT</Link>}
 {a[3]!==missing&&a[0]!=='Parte CRM'&&<Link className={link} href={'/servicio-tecnico?vista=equipos&activo='+encodeURIComponent(a[3])}>Ver equipo</Link>}
 {a[17]!==missing&&<Link className={link} href={'/servicio-tecnico?vista=parte&aviso='+encodeURIComponent(a[17])}>Ver parte</Link>}</details>)}
 {page>0&&<Link className={btn} href={href(group,page-1)}>Anterior</Link>} {list.length>(page+1)*25&&<Link className={btn} href={href(group,page+1)}>Siguiente</Link>}
 </section></section>
}
export default async function Maintenance({params:p,view,children}:{params:Record<string,string|undefined>,view:keyof typeof names,children:React.ReactNode}){
 if((await getServiceAccess())?.role!=='admin')return null;
 const base='/servicio-tecnico?vista='+view;
 const crm=Object.keys(p).some(k=>!['vista','busqueda','activo','grupo','mes','pg','dia'].includes(k));
 const Icon={equipos:Snowflake,contratos:ClipboardList,preventivos:CalendarDays,refrigerantes:Droplets}[view];
 const active='rounded-lg bg-blue-950 px-3 py-2 text-sm font-semibold text-white';
 const nav=<header className="mb-5 flex flex-wrap items-center justify-between gap-4">
 <div className="flex items-center gap-3"><span className="rounded-2xl bg-blue-950 p-3 text-white"><Icon size={24}/></span>
 <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Equipos y mantenimiento</p>
 <h2 className="text-2xl font-bold tracking-tight text-blue-950">{crm?({equipos:'Fichas de equipos',contratos:'Contratos y avisos',preventivos:'Visitas preventivas',refrigerantes:'Partes y exportación'})[view]:names[view]}</h2></div></div>
 <nav aria-label="Origen de datos" className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">
 <Link prefetch={false} className={crm?link:active} href={base}>Consultar Expertis</Link>
 <Link prefetch={false} className={crm?active:link} href={base+"&crm=1#gestion"}>{({equipos:'Fichas del CRM',contratos:'Contratos del CRM',preventivos:'Visitas del CRM',refrigerantes:'Partes y kilos'})[view]}</Link></nav></header>;
 const current=madridDate().slice(0,4);
 if(String(view)==='refrigerantes')return <Gas p={p}/>;
 const local=<details open={crm} className={box} id="gestion"><summary className={link}>Gestión interna · {({equipos:'Fichas de equipos',contratos:'Contratos y avisos',preventivos:'Visitas del CRM',refrigerantes:'Partes'})[view]}</summary>{children}</details>;
 const filter=p.grupo||'Todos',asset=(p.activo||'').slice(0,100),search=(p.busqueda||'').slice(0,100),page=Math.max(0,parseInt(p.pg||'')||0),month=(p.dia||p.mes||'').slice(0,10);
 const href=(grupo='Todos',pg=0,dia=month)=>base+'&'+new URLSearchParams({grupo,activo:asset,busqueda:search,pg:String(pg),dia});
 const d=await getReport(JSON.stringify({view,filter,asset,search,page,month})).catch(()=>null);
 if(!d)return <>{nav}{local}<p role="alert">Expertis no ha respondido. Puedes abrir la gestión del CRM.</p></>;
 function fields(r:Row){return <dl className="grid gap-2 text-sm sm:grid-cols-3">{Object.entries(r).filter(([,v])=>v!=null&&v!=='').map(([k,v])=><div key={k}><dt className="text-xs uppercase text-slate-500">{labels[k]||k}</dt><dd className="break-words">{k==='ot'?<Link prefetch={false} className={link} href={'/servicio-tecnico?vista=expertis&ot='+encodeURIComponent(String(v))}>{v}</Link>:fmt(v,k)}</dd></div>)}</dl>}
 const inventory=view==='equipos'||(view==='contratos'&&filter==='Sin plan');
 const today=madridDate();
 const noPlan=view==='contratos'&&inventory;
 const caption=inventory?'Una fila por equipo. La cobertura indica si tiene al menos un plan de mantenimiento vigente hoy.':({
 contratos:'Una fila por plan de revisión. Un contrato puede incluir varios equipos o planes.',
 preventivos:'Una fila por revisión prevista. Abre el detalle para consultar la orden de trabajo (OT) vinculada.',
 refrigerantes:'Una fila por artículo de refrigerante en una factura. Para consultar kilos añadidos o recuperados, abre Partes y kilos.'
 } as Record<string,string>)[view];
 const titles:Record<string,string>={
 'Todos':inventory?'Todos los equipos':view==='contratos'?'Todos los planes':view==='preventivos'?'Todas las revisiones':'Líneas de factura',
 'Con plan':'Con plan vigente','Sin plan':'Equipos sin plan vigente','Varias correctivas':'Dos o más OT correctivas',
 'Con OT':view==='equipos'?'Con historial de OT':'Con orden de trabajo','Sin OT':view==='preventivos'?'Pendientes sin orden':'Sin orden vinculada',
 '7 días':'Hoy y próximos 6 días','Programadas':'Pendientes con orden','Revisar':'Revisar fechas','Abonos':'Cantidad negativa',
 'Vencidas':'Pendientes fuera de plazo','Vigentes':'Planes vigentes','Vencidos':'Planes vencidos','Futuros':'Aún sin iniciar'
 };
 const label=(k:string)=>titles[k]||k;
 const help=inventory?'La garantía y el mantenimiento son independientes. Un equipo en garantía puede tener o no un plan vigente.':view==='contratos'?'Los planes que vencen en los próximos 30 días ya están incluidos en los vigentes.':view==='preventivos'?'Hoy está incluido en los próximos 7 días. Las revisiones fuera de plazo siguen pendientes aunque ya tengan una OT.':'Las líneas con cantidad negativa pueden tener una OT vinculada. No sumes las tarjetas.';
 const readable=(v:Row[string])=>v==null?'—':Number(v).toLocaleString('es-ES',{maximumFractionDigits:4});
 const headings=inventory?['Cliente y localidad','Equipo y referencia','Marca y modelo','Cobertura']:view==='contratos'?['Cliente y equipo','Plan de revisión','Vencimiento','Estado']:view==='preventivos'?['Cliente y equipo','Revisión y orden','Fecha prevista','Estado de revisión']:['Cliente y equipo','Artículo y factura','Fecha y cantidad','Base sin IVA'];
 const highlights=noPlan?['Sin plan']:({equipos:['Todos','Con plan','Sin plan','En garantía'],contratos:['Todos','Vigentes','Vencen en 30 días','Vencidos'],preventivos:['Todos','Hoy','7 días','Vencidas'],refrigerantes:['Todos','Con OT','Sin OT','Abonos']})[view];
 const number=(n:number)=>n.toLocaleString('es-ES',{useGrouping:true});
 const columns='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.35fr_1.5fr_1fr_1fr]';
 const visible=(r:Row)=>{
 const late=view==='preventivos'&&r.vigencia==='Vigente'&&r.fecha&&String(r.fecha)<today;
 const status=inventory?(r.cobertura==='Vigente'?'Con plan vigente':'Sin plan vigente'):view==='contratos'?({Vigentes:'Vigente',Futuros:'Aún sin iniciar',Vencidos:'Vencido',Revisar:'Revisar fechas'} as Record<string,string>)[String(r.situacion)]:view==='preventivos'?(['TER','TRE','CE'].includes(String(r.estado))?'Realizada':r.estado==='ANU'?'Anulada':r.vigencia!=='Vigente'?r.vigencia:late?'Vencida':r.fecha===today?'Para hoy':'Próxima'):r.baseEUR==null?'—':fmt(r.baseEUR,'baseEUR');
 return [[r.cliente||r.codigo||'Sin cliente',inventory?r.localidad:r.equipo],
 inventory?[r.activo,r.equipo]:view==='refrigerantes'?[r.concepto||r.articulo,[r.articulo,r.factura?'Factura '+r.factura:''].filter(Boolean).join(' · ')]:[r.revision,view==='contratos'?'Plan '+r.plan:r.ot||'Sin orden vinculada'],
 inventory?[r.marca,r.modelo]:view==='contratos'?[r.fin,null]:[r.fecha,view==='refrigerantes'?'Cantidad neta · '+readable(r.cantidad):null],
 [status,null]];
 };
 return <section className="space-y-4">{nav}{local}
 <p className="text-sm text-slate-700">{caption}</p>
 {noPlan&&<Link className={link} href={href()}>← Volver a los planes de mantenimiento</Link>}
 <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{highlights.filter(k=>d.counts[k]!=null).map(k=><Link key={k} href={href(k)} prefetch={false} aria-current={filter===k?'page':undefined} className={'rounded-2xl p-4 shadow-sm transition '+(filter===k?'bg-blue-950 text-white':'bg-white text-blue-950 hover:bg-blue-50')}>
 <span className="block text-sm font-medium">{label(k)}</span><b className="mt-1 block text-2xl tabular-nums">{number(d.counts[k])}</b></Link>)}</div>
 <div className="daily-card space-y-3"><form key={[search,filter,month].join('|')} className="flex flex-wrap items-end gap-3">
 <input type="hidden" name="vista" value={view}/><input type="hidden" name="activo" value={asset}/>
 <label className="w-full sm:w-auto sm:flex-1">Buscar<input name="busqueda" defaultValue={search} placeholder="Cliente, equipo o referencia"/></label>
 <label className="w-full sm:w-auto">Mostrar<select name="grupo" defaultValue={filter}>
 {Array.from(new Set(['Todos',...Object.keys(d.counts),filter])).map(k=><option key={k} value={k}>{noPlan&&k==="Todos"?"Volver a los planes":label(k)}{!noPlan&&d.counts[k]!=null?' · '+number(d.counts[k]):''}</option>)}</select></label>
 {['preventivos','refrigerantes'].includes(view)&&<label>Mes<input type="month" name="mes" defaultValue={month.slice(0,7)}/></label>}
 <button className="inline-flex items-center gap-2"><Search size={16}/>Filtrar</button><Link href={base} className={link}>Limpiar</Link></form>
 <details className="text-sm text-slate-600"><summary className="font-semibold text-blue-900">¿Qué cuentan las tarjetas?</summary><p className="mt-2">{help}</p><p>{inventory?hints.equipos:hints[view]}</p></details></div>
 {asset&&<div className={box}><b>Equipo {asset}</b><div className="flex flex-wrap gap-3">{Object.entries(names).map(([k,v])=><Link prefetch={false} className={link} key={k} href={'/servicio-tecnico?vista='+k+'&activo='+encodeURIComponent(asset)}>{v}</Link>)}</div>
 <details><summary className={link}>Historial · {d.history.length} OT</summary>{d.history.map((r,i)=><div key={i} className="border-t py-2">{fields(r)}<Link prefetch={false} className={link} href={'/servicio-tecnico?vista=presupuestos&lista=todos&anio='+String(r.fecha||current).slice(0,4)+'&buscar='+encodeURIComponent(String(r.ot))}>Buscar presupuestos del año de la OT</Link></div>)}</details></div>}
 {view==='preventivos'&&<div className={box}><p>Realizadas dentro de la selección · {d.completed} de {d.eligible} previstas hasta hoy con fechas válidas, sin anuladas {d.eligible?' · '+Math.round(d.completed*100/d.eligible)+' %':''}</p>
 <details><summary className={link}>Calendario diario · {month||'Elige un mes para acotar las fechas'}</summary><div className="grid grid-cols-2 gap-2 md:grid-cols-7">{Object.entries(d.calendar).reverse().map(([day,n])=><Link key={day} prefetch={false} className={btn} href={href(filter,0,day)}>{fmt(day,'')} · {n}</Link>)}</div></details></div>}
 {view==='refrigerantes'&&<details className={box}><summary className="font-semibold text-blue-950">Cantidades facturadas por artículo</summary>
 <p className="text-sm">Se descuentan las cantidades negativas. La unidad es el código de Expertis y no confirma el peso utilizado.</p>
 <table className="w-full text-left text-sm"><thead><tr><th>Artículo</th><th>Código de unidad</th><th className="text-right">Cantidad neta</th></tr></thead>
 <tbody>{Object.entries(d.articles).map(([k,n])=>{const [ref,unit]=k.split(' · ');return <tr key={k}><td className="py-2">{ref}</td><td>{unit}</td><td className="text-right">{readable(n)}</td></tr>})}</tbody></table></details>}
 <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
 <div className="flex items-center justify-between gap-2 p-5"><h3 className="font-bold text-blue-950">{label(filter)} · {number(d.total)} resultados {month&&" · "+fmt(month,"")}</h3>
 {d.total>0&&<small className="text-slate-500">Página {page+1} de {Math.ceil(d.total/25)}</small>}</div>
 <div className="hidden bg-blue-50 px-5 py-3 pr-14 text-xs font-bold uppercase tracking-wide text-blue-950 xl:block"><div className={columns}>{headings.map(h=><span key={h}>{h}</span>)}</div></div>
 {!d.rows.length&&<div className="p-8 text-center text-slate-600">Sin resultados para estos filtros. <Link className={link} href={base}>Ver todos</Link></div>}
 {d.rows.map((r,i)=><details key={[filter,page,asset,month,search,i].join('|')} className="group odd:bg-slate-50 open:bg-blue-50">
 <summary className="relative list-none py-4 pl-5 pr-14 hover:bg-blue-50 [&::-webkit-details-marker]:hidden">
 <div className={columns}>{visible(r).map(([v,sub],j)=>{
 const tone=/^(Con plan vigente|Vigentes|Vigente|Realizada)$/.test(String(v))?'bg-teal-100 text-teal-900':/Vencid|Revisar|Anulada/.test(String(v))?'bg-rose-100 text-rose-900':/Sin |Fuera/.test(String(v))?'bg-amber-100 text-amber-950':'bg-blue-100 text-blue-950';
 return <div key={j} className="min-w-0 break-words text-sm"><span className="mb-1 block text-xs font-medium text-slate-500 xl:hidden">{headings[j]}</span>
 <span className={j===3&&view!=='refrigerantes'?'inline-block rounded-full px-3 py-1 text-xs font-semibold '+tone:'font-semibold text-slate-800'}>{v==null||v===''?'—':fmt(v,'')}</span>
 {sub!=null&&sub!==''&&<span className="mt-1 block text-xs text-slate-600">{String(sub)}</span>}</div>
 })}</div><ChevronDown aria-hidden="true" className="absolute right-5 top-5 text-blue-900 transition group-open:rotate-180" size={18}/></summary>
 <div className="mx-4 mb-4 space-y-4 rounded-xl bg-white p-4">{fields(r)}
 {r.equipo&&<Link className={link} prefetch={false} href={'/servicio-tecnico?vista=equipos&activo='+encodeURIComponent(String(r.equipo))}>Consultar equipo, historial y planes ↗</Link>}</div></details>)}</section>
 {page>0&&<Link className={btn} href={href(filter,page-1)}>Anterior</Link>} {d.total>(page+1)*25&&<Link className={btn} href={href(filter,page+1)}>Siguiente</Link>}</section>
}
