import {ModuleMenu} from '@/components/module-menu';
import {db,user,columns,labels,normalize,type Row,type Fields} from './store';
import {read,history} from './expertis';
import {Refresh} from './refresh';
import {Inbox,Wrench,Power,Clock,FileText,ArrowLeft,ChevronRight} from 'lucide-react';
import Link from 'next/link';
import './style.css';
export const dynamic='force-dynamic';
const date=(s:string)=>s?s.split('-').reverse().join('/'):'Sin fecha';
const time=(t:number)=>new Date(t).toLocaleString('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'});
const menu=[['','Seguimiento',Inbox],['OT','Asistencias',Wrench],['PM','Puestas en marcha',Power],['pendientes','Pendientes',Clock],['docs','Documentos',FileText]] as const;
const name=(k:string)=>k==='PM'?'Puesta en marcha':'Asistencia';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string>>}){
 const actor=await user(),p=await searchParams,v=p.v||'',q=String(p.q||'');
 const local=db(d=>d.prepare('SELECT '+columns+' FROM cases ORDER BY rowid DESC').all()) as Row[];
 const data=await read();
 const all=data?[...local.filter(r=>!r.ref),...history(data,local)]:local;
 const inbox=db(d=>d.prepare("SELECT MAX(t) t FROM events WHERE actor='Correo HEIWA'").get()?.t);
 const registered=all.filter(r=>r.ref);
 const cards=[['','Registradas en Expertis',registered.length],['OT','Asistencias',registered.filter(r=>r.kind==='OT').length],['PM','Puestas en marcha',registered.filter(r=>r.kind==='PM').length],['pendientes','Pendientes de registro',all.length-registered.length]] as const;
 const list=all.filter(r=>(v==='pendientes'?!r.ref:v==='docs'?r.doc:r.ref&&(!['OT','PM'].includes(v)||r.kind===v))&&normalize([r.ref,r.kind,r.day,...Object.values(JSON.parse(r.fields))].join(' ')).includes(normalize(q)));
 const row=all.find(r=>r.id===p.id);
 return <div className="lg:pl-72 min-h-screen bg-slate-100"><ModuleMenu title="HEIWA · Posventa" user={actor}><nav className="space-y-2">{menu.map(([k,label,Icon])=><Link key={k} href={'/heiwa?v='+k} className={'flex gap-3 items-center rounded-xl p-3 text-sm font-semibold '+(v===k?'bg-white text-blue-950':'text-blue-100 hover:bg-white/10')}><Icon size={18}/>{label}</Link>)}</nav></ModuleMenu>
 <main className="hw mx-auto max-w-7xl p-4 sm:p-8">
 <header className="flex flex-wrap justify-between items-center gap-4"><div><small className="tracking-widest font-bold text-teal-700">HEIWA · POSVENTA</small><h1 className="text-3xl font-bold">{row?row.ref||name(row.kind):menu.find(m=>m[0]===v)?.[1]||'Seguimiento'}</h1></div>
 {row?<Link href="/heiwa" className="hwbtn"><ArrowLeft size={17}/>Volver</Link>:<Refresh/>}</header>
 <p className="text-sm text-slate-600">HEIWA FRANCE SAS · {data?'Expertis consultado el '+time(Date.now())+' (Madrid)':'Expertis no disponible · Copia del 18/12/2026'}</p>
 {!row&&<aside className="rounded-xl bg-white p-4 text-sm"><b>Correo HEIWA</b> · {inbox?'Último PDF recibido el '+time(Number(inbox)):'Sin recepciones automáticas registradas.'} <Link className="font-semibold text-blue-800" href="/heiwa?v=pendientes">Ver pendientes</Link></aside>}
 {row?<Detail row={row}/>:<>
 <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([k,label,total],i)=><Link className={'p-5 rounded-2xl '+['bg-blue-950 text-white','bg-blue-100','bg-teal-100','bg-amber-100'][i]} key={k} href={'/heiwa?v='+k}><span className="text-sm font-semibold">{label}</span><b className="block text-3xl mt-2">{total}</b></Link>)}</div>
 <section><h2>{v==='docs'?'Documentos':cards.find(c=>c[0]===v)?.[1]||'Órdenes registradas'} · {list.length}</h2>
 <p className="text-sm mt-2 text-slate-600">{v==='pendientes'?'Solicitudes del portal sin referencia HW vinculada.':'Actualización cada minuto. La referencia HW confirma el registro en Expertis.'}</p>
 <form className="flex flex-wrap items-center gap-2 my-4"><input type="hidden" name="v" value={v}/><input className="flex-1 min-w-40" name="q" defaultValue={q} placeholder="Buscar por orden, activo, nombre o serie" aria-label="Buscar"/><button>Buscar</button><Link className="p-2" href={'/heiwa?v='+v}>Limpiar</Link></form>
 <div className="overflow-x-auto"><table><thead><tr>{['Fecha de solicitud','Referencia','Solicitud','Usuario o instalación','Activo','Estado','Ficha'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{list.map(r=>{const f=JSON.parse(r.fields);return <tr key={r.id}><td>{date(r.day)}</td><td><Link href={'/heiwa?id='+r.id}>{r.ref||f.origen||"Sin referencia"}</Link></td><td>{name(r.kind)}</td><td>{f.nombre||'Por completar'}</td><td>{f.activo||'—'}</td><td><span className="rounded-lg bg-slate-100 px-2 py-1 ">{r.stage}</span>{!r.ref&&f.incidencia&&<p className="mt-1 text-xs text-slate-600">{f.incidencia}</p>}</td><td><Link href={'/heiwa?id='+r.id} aria-label="Abrir ficha"><ChevronRight/></Link></td></tr>})}</tbody></table></div>
 {!list.length&&<p className="p-5 text-center">No hay solicitudes en esta vista.</p>}
</section>
 </>}
 </main></div>
}
function Detail({row:r}:{row:Row}){
 const f:Fields=JSON.parse(r.fields);
 const events=db(d=>d.prepare('SELECT * FROM events WHERE id=? ORDER BY t DESC').all(r.id));
 const href='/heiwa/pdf?id='+r.id;
 return <><section><div className="flex flex-wrap gap-4 items-center"><h2>{r.stage}</h2>{!!r.doc&&<><a href={href} target="_blank" rel="noopener">Ver PDF</a><a href={href+'&descargar=1'}>Descargar PDF</a></>}</div>
 {r.ref&&f.serie&&<p>Serie en Expertis · {f.serie}</p>}
 <p className="mt-2 text-sm">{String(events.at(0)?.detail||'')}</p>
 <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">
 {Object.entries({kind:'Tipo',day:'Fecha de solicitud',...labels}).map(([k,label])=>{
 const value=k==='kind'?name(r.kind):k==='day'?date(r.day):f[k];
 return value?<div key={k} className={['problema','nota'].includes(k)?'col-span-full':''}><dt className="text-sm text-slate-500">{label}</dt><dd className="font-semibold break-words whitespace-pre-wrap">{value}</dd></div>:null
 })}</dl></section>
 {!!events.length&&<section><h2>Historial de la ficha</h2>{events.map((e,i)=><p key={i} className="mt-3 text-sm">{time(Number(e.t))} · {String(e.actor)} · {String(e.detail)}</p>)}</section>}</>
}
