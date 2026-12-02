import Link from 'next/link';
import { validCoverageDate } from './service-coverage';
import { listScheduledVisits, stages, type ScheduledVisit } from './service-store';

const base = '/gestion-estados?seccion=servicio-tecnico';
const control = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const link = 'font-semibold text-blue-900 underline';

export default async function ServiceSchedule({ date, technician, page, orders = false }: { date?: string; technician?: string; page?: string; orders?: boolean }) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
  const day = !orders && date && validCoverageDate(date) ? date : today;
  const name = technician?.slice(0, 250).trim() || '';
  const index = /^\d{1,5}$/.test(page || '') ? Number(page) : 0;
  const visits = await listScheduledVisits(day, name, index * 40, orders);
  const groups = new Map<string, ScheduledVisit[]>();
  for (const visit of visits.slice(0, 40)) {
    const group = groups.get(visit.technician);
    if (group) group.push(visit);
    else groups.set(visit.technician, [visit]);
  }
  const href = (date: string, page = 0) => base + '&' + new URLSearchParams({
    vista: orders ? 'ordenes' : 'agenda', fecha: date, ...(name ? { tecnico: name } : {}), ...(page ? { paginaAgenda: String(page) } : {}),
  });
  const adjacentDate = (step: number) => {
    const date = new Date(day + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + step);
    return date.toISOString().slice(0, 10);
  };

  return <section className="space-y-5">
    <h2 className="text-xl font-bold">{orders ? 'Órdenes de hoy' : 'Agenda de visitas'}</h2>
    {orders && <p className="text-sm text-slate-600">Visitas pendientes de hoy. Filtra por el nombre asignado al técnico.</p>}
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <form method="get" action="/gestion-estados" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="seccion" value="servicio-tecnico" />
        <input type="hidden" name="vista" value={orders ? 'ordenes' : 'agenda'} />
        {!orders && <label className="text-sm font-semibold">Fecha
          <input className={control} name="fecha" type="date" defaultValue={day} required />
        </label>}
        <label className="text-sm font-semibold">Técnico
          <input className={control} name="tecnico" placeholder="Nombre exacto" maxLength={250} defaultValue={name} />
        </label>
        <button className="rounded-lg bg-blue-950 px-4 py-2 font-semibold text-white">Ver visitas</button>
        {name && <Link href={base + '&vista=' + (orders ? 'ordenes' : 'agenda') + '&fecha=' + day} className={link}>Ver todos los técnicos</Link>}
      </form>
      {!orders && <nav aria-label="Navegación por fecha" className="flex flex-wrap gap-4 text-sm">
        <Link className={link} href={href(adjacentDate(-1))}>Día anterior</Link>
        <Link className={link} href={href(today)}>Hoy</Link>
        <Link className={link} href={href(adjacentDate(1))}>Día siguiente</Link>
      </nav>}
    </div>
    {groups.size === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5">
      {index ? 'No hay más visitas en esta página.' : orders ? 'No hay órdenes pendientes para hoy con este filtro.' : 'No hay visitas para esta fecha y filtro.'}
    </p>}
    {[...groups].map(([technician, records]) => <section key={technician} className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="font-bold">{technician || 'Técnico sin indicar'}</h3>
      <ul className="divide-y divide-slate-200">
        {records.map(visit => <li key={visit.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 text-sm">
          <time dateTime={visit.appointment} className="font-semibold tabular-nums">{visit.appointment.slice(11, 16)}</time>
          <Link className={link} href={base + '&aviso=' + visit.id + (orders ? '#cerrar-parte' : '')}>{visit.customer}{visit.equipment && ' · ' + visit.equipment}</Link>
          <span>{stages[visit.stage]}</span>
        </li>)}
      </ul>
    </section>)}
    <nav aria-label="Páginas de visitas" className="flex gap-4 text-sm">
      {index > 0 && <Link className={link} href={href(day, index - 1)}>Página anterior</Link>}
      {visits.length > 40 && <Link className={link} href={href(day, index + 1)}>Página siguiente</Link>}
    </nav>
  </section>;
}
