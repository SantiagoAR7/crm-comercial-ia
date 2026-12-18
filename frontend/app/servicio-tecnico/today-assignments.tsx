import { technicianOptions } from './technician-accounts';
import { madridDate } from './service-refrigerant';
import { query } from './service-store';

export default async function TodayAssignments() {
  const day = madridDate();
  const accounts = technicianOptions().sort((a,b)=>a.username.localeCompare(b.username,'es',{numeric:true}));
  const rows = await query<{technician_id:string; display_name:string}>('service_technician_days',{
    select:'technician_id,display_name',work_day:'eq.'+day
  }).catch(()=>null);
  const names = new Map(rows?.map(r=>[r.technician_id,r.display_name]));
  return <section className="mb-5 rounded-2xl bg-white p-5 text-blue-950 shadow-sm">
    <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">Asignaciones de hoy</h2>
      <time dateTime={day} className="font-semibold">{day.split('-').reverse().join('/')}</time>
    </header>
    {!rows ? <p role="alert">No se pudieron consultar las asignaciones. Actualiza la página.</p>
      : !accounts.length ? <p>Sin cuentas de técnico configuradas.</p>
      : <ul className="grid gap-2 sm:grid-cols-2">{accounts.map(({username,technicianId})=>{
        const name=names.get(technicianId);
        return <li key={username} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
          <strong>{username.replace(/^tecnico\s*(\d+)$/i,'Técnico $1')}</strong>
          {name ? <><span className="rounded-full bg-teal-100 px-3 py-1 text-sm text-teal-900">Asignado para hoy</span><b>{name}</b></>
            : <span className="text-sm text-slate-600">Pendiente de identificación</span>}
        </li>
      })}</ul>}
  </section>
}
