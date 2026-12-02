import Link from 'next/link';
import { query, type ServiceNotice } from './service-store';
import { technicianOptions } from './technician-accounts';
import { technicianDayName } from './service-technician-day';
import { madridDate } from './service-refrigerant';
import { chargeLabels, charges, payerLabels, priceForCustomer, validCoverageDate } from './service-coverage';
import { extraMoney, extraStatus } from './service-extra';

const base = '/servicio-tecnico';
const panel = 'space-y-3 rounded-2xl border bg-white p-5';
type OperationsRow = Pick<ServiceNotice, 'id' | 'stage' | 'customer' | 'equipment' | 'issue' | 'origin' | 'priority'
  | 'appointment' | 'startedAt' | 'technician' | 'technicianId' | 'preventiveDate' | 'quotes' | 'extraWork' | 'payers'>;
const detail = (id: string) => base + '?aviso=' + id;

async function rows(params: Record<string, string>, projections: Record<string, string>) {
  const fields = Object.entries(projections).map(([alias, path]) => alias + ':record->' + path);
  const result: OperationsRow[] = [];
  for (let offset = 0; ; offset += 200) {
    const page = await query<OperationsRow>('service_notices', {
      ...params, select: ['id', 'stage', ...fields].join(','), order: 'id.asc', offset: String(offset), limit: '200',
    });
    result.push(...page);
    if (page.length < 200) return result;
  }
}

const visits = {
  customer: '>customer', equipment: '>equipment', issue: '>issue', origin: '>origin', priority: '>priority',
  appointment: '>appointment', startedAt: '>startedAt', technician: '>technician', technicianId: '>technicianId', preventiveDate: '>preventiveDate',
};

export async function TeamToday({ filter }: { filter?: string }) {
  const today = madridDate();
  const options = technicianOptions();
  const [items, names] = await Promise.all([
    rows({ or: '(stage.eq.2,record->>appointment.gte.' + today + 'T00:00)' }, visits),
    Promise.all(options.map(option => technicianDayName(option.technicianId, today))),
  ]);
  return <section className={panel}>
    <h3 className="text-lg font-bold">Equipo hoy</h3>
    <nav aria-label="Filtrar técnicos" className="flex flex-wrap gap-3 text-sm">
      {([['todos', 'Todos'], ['activos', 'En intervención'], ['sin-intervencion', 'Sin intervención']] as const).map(([key,label]) =>
        <Link key={key} aria-current={filter === key || (!filter && key === 'todos') ? 'page' : undefined}
          href={base + '?vista=tecnicos&equipoEstado=' + key} className="font-semibold underline">{label}</Link>)}
    </nav>
    <div className="grid gap-3 md:grid-cols-2">
      {options.map(({ technicianId }, index) => {
        const own = items.filter(item => (item.technicianId || item.technician) === technicianId);
        const active = own.find(item => item.stage === 2 && item.startedAt);
        if ((filter === 'activos' && !active) || (filter === 'sin-intervencion' && active)) return null;
        const next = own.filter(item => item.stage === 2 && item.appointment?.startsWith(today) && !item.startedAt)
          .sort((a, b) => a.appointment.localeCompare(b.appointment))[0];
        const remaining = own.filter(item => item.stage === 2 && item.appointment?.startsWith(today));
        const overdue = own.filter(item => item.stage === 2 && item.origin === 'Preventivo' && item.preventiveDate && item.preventiveDate < today);
        return <article key={technicianId} className="space-y-1 rounded-xl border p-4">
          <h4 className="font-bold">{technicianId}{names[index] && ' - ' + names[index]}</h4>
          <p>{active ? <Link className="underline" href={detail(active.id)}>En intervención · {active.customer}</Link> : 'Sin intervención en curso'}</p>
          {next && <p><Link className="underline" href={detail(next.id)}>Próxima cita · {next.appointment.slice(11)} · {next.customer}</Link></p>}
          <p className="text-sm">{remaining.filter(item => item.origin !== 'Preventivo').length} avisos · {remaining.filter(item => item.origin === 'Preventivo').length} revisiones pendientes hoy</p>
          {!!overdue.length && <p className="text-sm font-semibold text-amber-800">{overdue.length} revisiones vencidas</p>}
        </article>;
      })}
    </div>
  </section>;
}

export async function DispatchBoard({ date }: { date?: string }) {
  const current = date && validCoverageDate(date) ? date : madridDate();
  const items = await rows({ stage: 'in.(0,1,2)' }, visits);
  const unassigned = items.filter(item => !item.appointment)
    .sort((a, b) => Number(b.priority === 'Urgente') - Number(a.priority === 'Urgente'));
  const dayLink = (step: number) => {
    const day = new Date(current + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + step);
    return base + '?vista=despacho&fecha=' + day.toISOString().slice(0, 10);
  };
  const scheduled = items.filter(item => item.appointment?.startsWith(current)).sort((a, b) => a.appointment.localeCompare(b.appointment));
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-bold">Avisos y agenda</h2>
      <div className="flex flex-wrap gap-3"><Link className="underline" href={base + '?vista=avisos'}>Lista de avisos</Link>
        <Link className="underline" href={base + '?vista=agenda&periodo=semana'}>Agenda semanal</Link><Link className="underline" href={base + '?nuevo=1'}>Nuevo aviso</Link></div>
    </div>
    <nav className="flex flex-wrap gap-4 text-sm" aria-label="Cambiar día de agenda">
      <Link className="underline" href={dayLink(-1)}>Día anterior</Link>
      <Link className="underline" href={base + '?vista=despacho'}>Hoy</Link>
      <Link className="underline" href={dayLink(1)}>Día siguiente</Link>
    </nav>
    <form method="get" className="flex items-end gap-2"><input type="hidden" name="vista" value="despacho" />
      <label>Fecha<input className="block rounded border p-2" type="date" name="fecha" defaultValue={current} /></label><button className="rounded bg-blue-950 p-2 text-white">Ver agenda</button>
    </form>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <section className={panel}><h3 className="font-bold">Sin cita · {unassigned.length}</h3>
        {unassigned.map(item => <article key={item.id} className="border-t py-2">
          {item.priority === 'Urgente' && <p className="text-sm font-bold text-amber-800">Urgente</p>}
          <Link className="font-semibold underline" href={detail(item.id)}>{item.customer}</Link><p className="break-words text-sm">{item.issue}</p>
        </article>)}
      </section>
      <section className={panel}><h3 className="font-bold">Agenda del día</h3>
        {scheduled.length ? scheduled.map(item => <article key={item.id} className="border-t py-2">
          <p className="text-sm font-semibold">{item.appointment.slice(11)} · {item.technician} · {item.origin === 'Preventivo' ? 'Revisión' : item.priority === 'Urgente' ? 'Aviso urgente' : 'Aviso'}</p>
          <Link className="underline" href={detail(item.id)}>{item.customer}</Link>
        </article>) : <p>No hay visitas agendadas para esta fecha.</p>}
      </section>
    </div>
  </section>;
}

export async function QuoteQueue({ filter }: { filter?: string }) {
  const entries = await rows({ stage: 'in.(1,2,3)', or: '(record->quotes.not.is.null,record->extraWork.not.is.null)' }, {
    customer: '>customer', equipment: '>equipment', issue: '>issue', quotes: 'quotes', extraWork: 'extraWork', payers: 'payers',
  });
  const cards = entries.flatMap(notice => {
    const version = notice.quotes?.length || 0;
    const quote = notice.quotes?.at(-1);
    const originals = quote ? [{
      id: notice.id, notice, description: notice.issue, date: quote.issuedAt, version,
      amount: priceForCustomer(notice.payers, quote.amounts), recipient: quote.customerDelivery?.recipient,
      quote, status: quote.decision?.outcome === 'accepted' ? 'Aceptado' : quote.decision ? 'Rechazado' : quote.customerDelivery ? 'Pendiente de aprobación' : 'Por enviar',
    }] : [];
    return [...originals, ...(notice.extraWork || []).map(extra => ({
      id: extra.id, notice, description: extra.description, date: extra.recordedAt, version: 0,
      quote: undefined, amount: extra.amount, recipient: extra.mail?.recipient, status: extraStatus(extra),
    }))];
  }).sort((a, b) => b.date.localeCompare(a.date));
  const statuses = ['Todos', 'Por cotizar', 'Por enviar', 'Pendiente de aprobación', 'Aceptado', 'Rechazado'];
  const active = filter && statuses.includes(filter) ? filter : 'Todos';
  const visible = cards.filter(card => active === 'Todos' || card.status === active);
  return <section className="space-y-4">
    <h2 className="text-xl font-bold">Presupuestos</h2>
    <nav aria-label="Estado del presupuesto" className="flex flex-wrap gap-2">
      {statuses.map(status => <Link key={status} aria-current={status === active ? 'page' : undefined} className="rounded-full border bg-white px-3 py-2 text-sm underline"
        href={base + '?vista=presupuestos&estado=' + encodeURIComponent(status)}>{status}</Link>)}
    </nav>
    {visible.map(({ id, notice, description, date, version, amount, recipient, status, quote }) => <article key={id} className={panel}>
      <p className="text-sm font-semibold">{status} · {version ? 'Original, versión ' + version : 'Adicional'} · {date.slice(0, 10)}</p>
      <h3 className="font-bold">{notice.customer}{notice.equipment && ' · ' + notice.equipment}</h3>
      <p className="whitespace-pre-wrap break-words">{description}</p>
      <p>{amount == null ? 'Importe pendiente' : extraMoney.format(amount / 100)}{recipient && ' · ' + recipient}</p>
      {quote && <details>
        <summary className="cursor-pointer font-semibold">Desglose e historial de versiones</summary>
        <dl className="grid grid-cols-2 gap-1 py-2 text-sm">
          {charges.map(charge => {
            const payer = notice.payers?.[charge] || 'customer';
            const cost = quote.amounts[charge];
            return <div className="contents" key={charge}><dt>{chargeLabels[charge]} · {payerLabels[payer]}</dt>
              <dd>{payer === 'customer' && cost !== null ? extraMoney.format(cost / 100) : '—'}</dd></div>;
          })}
        </dl>
        {(notice.quotes?.length || 0) > 1 && <ol className="list-disc pl-5 text-sm">
          {notice.quotes?.slice(0, -1).map((previous, index) => <li key={index}>
            Versión {index + 1} · {previous.issuedAt.slice(0,10)} · {previous.decision?.outcome === 'accepted' ? 'Aceptada' : previous.decision?.outcome === 'rejected' ? 'Rechazada' : 'Sustituida'}
          </li>)}
        </ol>}
      </details>}
      <div className="flex gap-3"><Link className="underline" href={detail(notice.id) + (version ? '' : '#extras')}>Abrir aviso</Link>
        {!!version && <a className="underline" href={base + '/documento?' + new URLSearchParams({ aviso: notice.id, tipo: 'presupuesto', version: String(version) })}>Descargar PDF</a>}
      </div>
    </article>)}
    {!visible.length && <p>No hay presupuestos con este estado.</p>}
  </section>;
}
