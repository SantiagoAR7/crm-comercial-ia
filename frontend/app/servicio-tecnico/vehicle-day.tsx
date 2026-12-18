import {currentDriver} from './driver-session';
import {personalHistory} from './vehicle-day-store';
import {dailyFleet,normalizePlate} from './vehicle-day-store';
import {madridDate} from './service-refrigerant';
import type {Vehicle} from './service-vehicle-store';
import DayForm from './vehicle-day-form';

export default async function VehicleDay({technician,params:p,fleet}:{technician?:string;params:Record<string,string|undefined>;fleet:Vehicle[]}){
 const today=madridDate();
 const day=!technician&&p.fecha&&/^\d{4}-\d\d-\d\d$/.test(p.fecha)?p.fecha:today;
 const title=day.split('-').reverse().join('/');
 if(technician){const person=await currentDriver();if(!person)return null;
  const name=person.name,page=Math.max(0,Math.min(100000,Number.parseInt(p.historial||'0')||0));
 const history=personalHistory(person.id,page*20);
 const href=(n:number)=>'/servicio-tecnico?vista=vehiculos&historial='+n+'#historial';
 return <section className="daily-card space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3>Vehículo de hoy · {title}</h3></div>
 {p.resultado==='diario'&&<p role="status" className="rounded-lg bg-teal-50 p-3">Registro enviado a Administración. Si cambias de vehículo, registra la nueva matrícula.</p>}
 <p>Indica la matrícula del coche o furgoneta que utilizas. Adjunta una o dos fotos por vehículo. Evita fotografiar personas o documentos.</p><DayForm name={name}/>
 <h3 id="historial">Mi historial de vehículos · {name}</h3>
 {!history.length&&<p>Sin registros en esta página.</p>}
 {history.slice(0,20).map(r=><div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3" key={r.id}><b>{r.day.split('-').reverse().join('/')} · {r.plate}</b>
 {[1,2].slice(0,r.second?2:1).map(n=><a className="rounded-lg bg-blue-100 p-2" key={n} target="_blank" rel="noopener noreferrer" href={'/servicio-tecnico/vehiculos/diario?id='+r.id+'&foto='+n}>Foto {n}</a>)}</div>)}
 {page>0&&<a href={href(page-1)}>Anterior</a>} {history.length>20&&<a href={href(page+1)}>Siguiente</a>}</section>;}
 const driver=p.conductor||'';
 const plate=normalizePlate(p.matricula||'');
 const records=dailyFleet(db=>db.prepare('SELECT id,driver,plate,account,created,extra IS NOT NULL AS second FROM usage WHERE day=? ORDER BY created DESC').all(day)) as {id:string,driver:string,plate:string,account:string,created:string,second:number}[];
 const list=records.filter(r=>(!driver||driver===r.driver)&&r.plate.includes(plate));
 return <section className="daily-card space-y-4"><h2 className="text-xl">Registro diario de vehículos · {title}</h2>
 <form className="flex flex-wrap items-end gap-3" method="get"><input type="hidden" name="vista" value="vehiculos"/>
 <label>Fecha<input type="date" name="fecha" required defaultValue={day} max={today}/></label>
 <label>Conductor de la jornada<select name="conductor" defaultValue={driver}><option value="">Todos</option>{Array.from(new Set(records.map(r=>r.driver)),name=><option key={name} value={name}>{name}</option>)}</select></label>
 <label>Matrícula<input name="matricula" defaultValue={plate}/></label><button>Consultar</button></form>
 <p>{list.length} registros · {new Set(list.map(r=>r.driver)).size} conductores · {new Set(list.map(r=>r.plate)).size} vehículos</p>
 {!list.length&&<p>Sin registros para esta selección.</p>}
 {list.map(r=><article key={r.id} className="adm-row flex flex-wrap items-center justify-between gap-3"><div><b>{r.driver} · {r.plate}</b><p>{fleet.find(v=>normalizePlate(v.plate)===r.plate)?.model||'Sin ficha de flota'}</p><small>Enviado desde {r.account} · {new Date(r.created).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid'})} Madrid</small></div>
 <div className="flex gap-2">{[1,2].slice(0,r.second?2:1).map(n=>{
 const src='/servicio-tecnico/vehiculos/diario?id='+r.id+'&foto='+n;
 return <a key={n} href={src} target="_blank" rel="noopener noreferrer"><img loading="lazy" src={src} alt={'Foto '+n+' de '+r.plate} className="h-20 w-28 rounded-xl object-cover"/></a>
 })}</div></article>)}</section>
}
