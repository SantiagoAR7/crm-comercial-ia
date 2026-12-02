import Link from 'next/link';
import { madridDate } from './service-refrigerant';
import { query, type ServiceNotice } from './service-store';

const base = '/servicio-tecnico?vista=panel';
const periods = [
  { id: '7', label: '7 días' }, { id: '14', label: '14 días' },
  { id: '30', label: '30 días' }, { id: 'mes', label: 'Este mes' },
] as const;
type Row = Pick<ServiceNotice, 'id' | 'stage' | 'origin' | 'priority' | 'preventiveDate'
  | 'firstAttendedAt' | 'startedAt' | 'finishedAt' | 'appointment' | 'incompleteVisits'> & { created_at: string };

function shift(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shortDate(day: string) {
  return day.slice(8) + '/' + day.slice(5, 7);
}

function businessDate(instant: string) {
  return new Date(instant).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
}

function duration(values: number[]) {
  if (!values.length) return 'Sin datos';
  const minutes = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min';
}

async function metricsRows(params: Record<string, string>) {
  const all: Row[] = [];
  const size = 300;
  for (let offset = 0; ; offset += size) {
    const rows = await query<Row>('service_notices', {
      ...params, order: 'id.asc', offset: String(offset), limit: String(size),
      select: 'id,stage,created_at,origin:record->>origin,priority:record->>priority,preventiveDate:record->>preventiveDate,firstAttendedAt:record->>firstAttendedAt,startedAt:record->>startedAt,finishedAt:record->>finishedAt,appointment:record->>appointment,incompleteVisits:record->incompleteVisits',
    });
    all.push(...rows);
    if (rows.length < size) return all;
  }
}

export default async function ServiceDashboard({ period }: { period?: string }) {
  const selected = periods.find(option => option.id === period)?.id || '14';
  const today = madridDate();
  const start = selected === 'mes' ? today.slice(0, 7) + '-01' : shift(today, 1 - Number(selected));
  const before = shift(start, -1) + 'T00:00:00Z';
  const [open, activity] = await Promise.all([
    metricsRows({ stage: 'in.(0,1,2)' }),
    metricsRows({ or: '(created_at.gte.' + before + ',record->>finishedAt.gte.' + before
      + ',record->>preventiveDate.gte.' + start + ',record->>firstAttendedAt.gte.' + before + ',record->>startedAt.gte.' + before + ')' }),
  ]);
  const pending = open.filter(row => row.origin !== 'Preventivo');
  const due = open.filter(row => row.origin === 'Preventivo' && row.preventiveDate && row.preventiveDate <= today);
  const overdue = due.filter(row => row.preventiveDate! < today).length;
  const urgentOpen = pending.filter(row => row.priority === 'Urgente');
  const withoutVisit = urgentOpen.filter(row => !row.appointment).length;
  const urgentTimes: number[] = [];
  const closeTimes: number[] = [];
  const days = new Map<string, { opened: number; closed: number; urgent: number; high: number; planned: number; onTime: number; completed: number }>();
  for (let day = start; day <= today; day = shift(day, 1)) days.set(day, { opened: 0, closed: 0, urgent: 0, high: 0, planned: 0, onTime: 0, completed: 0 });
  for (const row of activity) {
    if (row.origin === 'Preventivo') {
      const planned = row.preventiveDate && days.get(row.preventiveDate);
      if (planned) {
        planned.planned++;
        if (row.stage === 3 && row.finishedAt) {
          planned.completed++;
          if (businessDate(row.finishedAt) <= row.preventiveDate!) planned.onTime++;
        }
      }
      continue;
    }
    const opened = days.get(businessDate(row.created_at));
    if (opened) {
      opened.opened++;
      if (row.priority === 'Urgente') opened.urgent++;
      if (row.priority === 'Alta') opened.high++;
    }
    const received = Date.parse(row.created_at);
    if (row.stage === 3 && row.finishedAt) {
      const closed = days.get(businessDate(row.finishedAt));
      if (closed) {
        closed.closed++;
        const elapsed = (Date.parse(row.finishedAt) - received) / 60000;
        if (elapsed >= 0) closeTimes.push(elapsed);
      }
    }
    if (row.priority !== 'Urgente') continue;
    const attended = [row.firstAttendedAt, row.startedAt, ...(row.incompleteVisits || []).map(visit => visit.startedAt)]
      .filter((value): value is string => Boolean(value)).sort()[0];
    if (attended && days.has(businessDate(attended))) {
      const elapsed = (Date.parse(attended) - received) / 60000;
      if (elapsed >= 0) urgentTimes.push(elapsed);
    }
  }
  const peak = Math.max(1, ...[...days.values()].map(day => Math.max(day.opened, day.closed)));
  const card = 'space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
  const figure = 'block text-4xl font-bold tabular-nums text-blue-950';
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold text-blue-950">Panel de Servicio técnico</h2>
        <p className="text-sm text-slate-600">Pendientes actuales y actividad del {shortDate(start)} al {shortDate(today)}.</p>
      </div>
      <nav aria-label="Periodo de actividad" className="flex flex-wrap gap-2">
        {periods.map(option => <Link key={option.id} href={base + '&periodoPanel=' + option.id}
          aria-current={selected === option.id ? 'page' : undefined}
          className={'rounded-full border px-3 py-1.5 text-sm font-semibold ' + (selected === option.id ? 'bg-blue-950 text-white' : 'bg-white text-blue-950')}>
          {option.label}
        </Link>)}
      </nav>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Link className={card} href="/servicio-tecnico?vista=avisos">
        <h3 className="font-semibold">Avisos pendientes</h3><strong className={figure}>{pending.length}</strong>
        <p className="text-sm text-slate-600">{urgentOpen.length} urgentes · {withoutVisit} urgentes sin cita</p>
      </Link>
      <Link className={card} href="/servicio-tecnico?vista=preventivos">
        <h3 className="font-semibold">Revisiones pendientes</h3><strong className={figure}>{due.length}</strong>
        <p className="text-sm text-slate-600">{overdue} vencidas · {due.length - overdue} para hoy</p>
      </Link>
      <article className={card}>
        <h3 className="font-semibold">Primera atención urgente</h3><strong className={figure}>{duration(urgentTimes)}</strong>
        <p className="text-sm text-slate-600">Desde el alta hasta el primer inicio registrado · {urgentTimes.length} avisos</p>
      </article>
      <article className={card}>
        <h3 className="font-semibold">Tiempo medio de resolución</h3><strong className={figure}>{duration(closeTimes)}</strong>
        <p className="text-sm text-slate-600">Desde el alta hasta el cierre del parte · {closeTimes.length} avisos</p>
      </article>
    </div>
    <section className={card}>
      <h3 className="text-lg font-bold">Avisos por día</h3>
      <p className="text-sm text-slate-600">Recibidos por prioridad: naranja urgente, azul oscuro alta y azul claro normal o baja. Verde: resueltos.</p>
      <div className="max-h-80 space-y-2 overflow-y-auto pr-2">
        {[...days].reverse().map(([day, values]) => <div key={day} className="grid grid-cols-[3rem_minmax(0,1fr)_4rem] items-center gap-2 text-xs">
          <time dateTime={day}>{shortDate(day)}</time>
          <div className="space-y-1" aria-hidden="true">
            <div className="flex h-2 overflow-hidden rounded">
              <div className="bg-amber-600" style={{ width: values.urgent / peak * 100 + '%' }} />
              <div className="bg-blue-900" style={{ width: values.high / peak * 100 + '%' }} />
              <div className="bg-sky-500" style={{ width: (values.opened - values.urgent - values.high) / peak * 100 + '%' }} />
            </div>
            <div className="h-2 rounded bg-emerald-600" style={{ width: (values.closed / peak * 100) + '%' }} />
          </div>
          <span aria-label={values.opened + ' recibidos y ' + values.closed + ' resueltos'} className="text-right tabular-nums">{values.opened} / {values.closed}</span>
        </div>)}
      </div>
    </section>
    <details className={card}>
      <summary className="cursor-pointer font-bold">Revisiones planificadas y realizadas</summary>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr><th scope="col">Fecha prevista</th><th scope="col">Planificadas</th><th scope="col">En plazo</th><th scope="col">Terminadas</th><th scope="col">Pendientes</th></tr></thead>
        <tbody>{[...days].reverse().map(([day, values]) => <tr className="border-t text-center" key={day}>
          <th scope="row" className="py-1">{shortDate(day)}</th><td>{values.planned}</td><td>{values.onTime}</td>
          <td>{values.completed}</td><td>{values.planned - values.completed}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}
