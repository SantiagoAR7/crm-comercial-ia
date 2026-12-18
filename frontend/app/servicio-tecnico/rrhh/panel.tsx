import {Heading,Metrics} from '../admin-kit';

import { redirect } from 'next/navigation';
import {current} from './auth';
import {list,submit} from './store';
const path='/servicio-tecnico?vista=rrhh';
async function send(f:FormData){
 'use server';
 const user=await current();
 if(!user)redirect('/');
 const allowed=user.manager?['Aprobada','Rechazada','Registrada','Nomina']:['Vacaciones','Incapacidad'];
 if(!allowed.includes(String(f.get('kind'))))redirect(path+'&resultado=error');
 const ok=await submit(user,f);
 redirect(path+'&resultado='+(ok?'guardado':'error'));
}
const card='rounded-2xl border border-slate-200 bg-white p-5 space-y-4';
const button='rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white';
export default async function HR({result}:{result?:string}){
 const user=await current();
 if(!user)return <p>Piloto disponible solo para Tecnico1.</p>;
 const rows=list(user);
 if(user.manager)return <div className="adm-area space-y-5">
 <Heading view="rrhh" note="Piloto compartido · Tecnico1 · Solo datos ficticios"/>
 <Metrics items={[['Solicitudes',rows.filter(r=>r.kind!=='Nomina').length],['Vacaciones',rows.filter(r=>r.kind==='Vacaciones').length],['Pendientes',rows.filter(r=>r.kind!=='Nomina'&&r.status==='Pendiente').length],['Comprobantes',rows.filter(r=>r.kind==='Nomina').length]]}/>
 {result==='guardado'&&<p role="status" className="rounded-lg bg-green-50 p-3">Cambio guardado en el espacio de Tecnico1.</p>}
 {result==='error'&&<p role="alert">Comprueba si la solicitud ya se resolvió o si ya existe un comprobante para ese mes. El PDF debe ser de hasta 900 KB.</p>}
 <section className={card}><h2 className="text-lg font-bold">Solicitudes · Tecnico1</h2>
 {!rows.some(r=>r.kind!=='Nomina')&&<p>No hay solicitudes registradas.</p>}
 {rows.filter(r=>r.kind!=='Nomina').map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 adm-row">
 <div><strong>{r.kind}</strong><p>{r.start} al {r.end}</p></div>
 {!!r.file&&<Files id={r.id}/>}
 {r.status==='Pendiente'?<form action={send} className="flex flex-wrap gap-2">
 <input type="hidden" name="id" value={r.id}/>
 {r.kind==='Vacaciones'?<><button className={button} name="kind" value="Aprobada">Aprobar</button><button className="rounded-lg border px-4 py-2 text-red-800" name="kind" value="Rechazada">Rechazar</button></>:<button className={button} name="kind" value="Registrada">Registrar incapacidad</button>}
 </form>:<strong>{r.status}</strong>}</div>)}</section>
 <section className={card}><h2 className="text-lg font-bold">Comprobantes de pago · Tecnico1</h2>
 <form action={send} className="flex flex-wrap items-end gap-4">
 <input type="hidden" name="owner" value="piloto-tecnico1"/><input type="hidden" name="kind" value="Nomina"/>
 <label>Periodo<input required type="month" name="start" className="block rounded-lg border p-2"/></label>
 <label>PDF ficticio de hasta 900 KB<input type="file" name="pdf" required accept="application/pdf" className="block max-w-full text-sm"/></label>
 <button className={button}>Publicar comprobante</button></form>
 {rows.filter(r=>r.kind==='Nomina').map(r=><div key={r.id} className="flex flex-wrap justify-between gap-3 adm-row">Nómina · {r.start}<Files id={r.id}/></div>)}
 </section></div>;
 return <div className="space-y-5">
 <h2 className="text-xl font-bold">Mi espacio de RR. HH. · Tecnico1</h2>
 <p className="text-sm text-slate-600">Piloto de pruebas. Solo datos ficticios. Administración y Tecnico1 comparten estas solicitudes.</p>
 {result==='guardado'&&<p role="status" className="bg-green-50 p-3">Solicitud de prueba guardada. Pendiente de revisión.</p>}
 {result==='error'&&<p role="alert">Revisa las fechas, el archivo y si ya existe una solicitud para ese periodo.</p>}
 <div className="grid gap-4 xl:grid-cols-2">{['Vacaciones','Incapacidad'].map(kind=><form key={kind} action={send} className={card}>
 <h3 className="font-bold text-lg">{kind}</h3><input type="hidden" name="kind" value={kind}/>
 <div className="flex flex-wrap gap-3">{['Desde','Hasta'].map((label,i)=><label key={label}>{label}<input className="block rounded-lg border p-2" required type="date" name={i?'end':'start'}/></label>)}</div>
 {kind==='Incapacidad'&&<label className="block text-sm">Justificante opcional en PDF de hasta 900 KB. Evita incluir diagnósticos.<input className="mt-2 block max-w-full" type="file" name="pdf" accept="application/pdf"/></label>}
 <button className={button}>{kind==='Vacaciones'?'Solicitar vacaciones':'Registrar incapacidad'}</button></form>)}</div>
 {['Mis solicitudes','Comprobantes de pago'].map((title,i)=>{
 const subset=rows.filter(r=>(r.kind==='Nomina')===Boolean(i));
 return <section className={card} key={title}><h3 className="font-bold text-lg">{title}</h3>
 {!subset.length&&<p>{i?'Aún no hay comprobantes disponibles.':'Todavía no has registrado solicitudes.'}</p>}
 {subset.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-3 adm-row"><span>{i?'Nómina':r.kind} · {r.start}{!i&&' al '+r.end}</span><strong>{r.status}</strong>{!!r.file&&<Files id={r.id}/>}</div>)}</section>})}</div>
}

function Files({id}:{id:string}){return <span className="flex flex-wrap items-center gap-4">
 <a className="font-semibold text-blue-900 underline underline-offset-2" target="_blank" rel="noopener noreferrer" href={'/servicio-tecnico/rrhh/documento?id='+id+'&vista=ver'}>Ver PDF<span className="sr-only"> en otra pestaña</span></a>
 <a className="text-blue-800 underline" href={'/servicio-tecnico/rrhh/documento?id='+id}>Descargar PDF</a></span>}
