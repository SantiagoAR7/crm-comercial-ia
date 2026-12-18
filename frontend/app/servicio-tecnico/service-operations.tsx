import {roster} from "./field-roster";
import {load} from './daily-data';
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

export async function DispatchBoard({ date, selected }: { date?: string; selected?: string }) {
  const current = date && validCoverageDate(date) ? date : madridDate();
  const month=current.slice(0,7);
  const first=new Date(month+'-01T00:00:00Z');
  const offset=(first.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const [raw,source]=await Promise.all([rows({stage:'in.(0,1,2)'},visits),load(month+'-01',month+'-'+days,'4').catch(()=>null)]);
  const pool=raw.filter(r=>r.appointment?.startsWith(month+'-')&&!/^\s*\[?PRUEBA\b/i.test(r.customer||''));
  // Plantilla de campo autorizada para la agenda, independiente de las OT del mes.
  const keyFor=(id?:string|null)=>{
    const k='E:'+(id||'').trim().toUpperCase();
    return roster.has(k)?k:'other';
  };
  const filter=selected&&roster.has(selected)?selected:'';
  const orders=(source||[]).filter(r=>!filter||filter===keyFor(r.asignado));
  const items=pool.filter(r=>!filter||filter===keyFor(r.technicianId||r.technician));
  const dayOrders=orders.filter(r=>r.fecha===current);
  const scheduled=items.filter(r=>r.appointment.startsWith(current)).sort((a,b)=>a.appointment.localeCompare(b.appointment));
  const href=(d:string)=>base+'?vista=despacho&'+new URLSearchParams({fecha:d,responsable:filter});
  const dayLink=(step:number)=>href(new Date(Date.parse(current)+step*86400000).toISOString().slice(0,10));
  const names=Array.from(roster).sort((a,b)=>a[1].localeCompare(b[1],'es'));
  return <section className="space-y-4">
    <div className="daily-card space-y-4">
    <h2 className="text-xl font-bold">Agenda por técnico</h2>
    <form className="flex flex-wrap items-end gap-3" key={current+filter}><input type="hidden" name="vista" value="despacho"/>
    <label>Fecha<input type="date" required name="fecha" defaultValue={current}/></label>
    <label>Técnico<select name="responsable" defaultValue={filter}>
    <option value="">Todos los técnicos</option>

    {names.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <button>Ver agenda</button></form>
    <nav className="flex flex-wrap gap-3">{[-1,0,1].map((step,i)=><Link key={step} prefetch={false} className="underline" href={step?dayLink(step):href(madridDate())}>{['Día anterior','Hoy','Día siguiente'][i]}</Link>)}</nav></div>
    <section className="daily-card space-y-3">
      <div className="flex items-center justify-between"><Link className="underline" href={dayLink(-Number(current.slice(8)))}>Anterior</Link>
      <h3 className="capitalize">{first.toLocaleDateString('es-ES',{month:'long',year:'numeric',timeZone:'UTC'})}</h3>
      <Link className="underline" href={dayLink(days-Number(current.slice(8))+1)}>Siguiente</Link></div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">{['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(k=><b key={k}>{k}</b>)}
      {Array.from({length:days},(_,i)=>{
       const d=month+'-'+String(i+1).padStart(2,'0'),n=items.filter(a=>a.appointment?.startsWith(d)).length,x=orders.filter(r=>r.fecha===d).length;
       return <Link prefetch={false} key={d} style={i===0?{gridColumnStart:offset+1}:undefined} href={href(d)} className={'rounded-lg py-2 '+(current===d?'bg-blue-950 text-white':n||x?'bg-teal-100':'bg-slate-50 hover:bg-blue-100')}>{i+1}<span className="block text-xs font-bold">{x?x+' OT':'·'}{n?' / '+n+' CRM':''}</span></Link>
      })}</div><p className="text-sm text-slate-600">OT · Órdenes abiertas por fecha de realización y operario solicitante de Expertis. El técnico que realiza la visita puede cambiar. CRM · Citas abiertas. Una fecha de Expertis no confirma una cita. Los dos recuentos pueden coincidir.</p>
      {!source&&<p role="alert">Expertis no ha respondido. Solo se muestran citas del CRM.</p>}
    </section>
    <section className="daily-card space-y-4">
    <h3>Agenda del día · {current.split('-').reverse().join('/')}</h3>
    {!filter&&<p className="text-sm text-slate-600">{names.length} técnicos · Incluye a quienes no tienen OT abiertas ni citas registradas.</p>}
    {[...names,['other','Sin técnico de la plantilla identificado']].map(([id,name])=>{
      const visits=scheduled.filter(r=>id===keyFor(r.technicianId||r.technician));
      const jobs=dayOrders.filter(r=>id===keyFor(r.asignado));
      if(filter&&filter!==id)return null;
      if(!jobs.length&&!visits.length){
        if(id==='other')return null;
        return <div data-agenda-id={id} key={id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-4">
          <strong className="font-semibold">{name}</strong>
          <span className="text-sm text-slate-600">{source?'0 OT abiertas · Sin citas CRM':'OT no disponibles · Sin citas CRM'}</span>
        </div>
      }
      return <details data-agenda-id={id} key={id+current+filter} open={!!filter} className="rounded-xl bg-slate-50 p-4">
      <summary className="font-semibold">{name} · {source?jobs.length+' OT abiertas':'OT no disponibles'}{visits.length?' · '+visits.length+' citas CRM':''}</summary>
      {visits.map(r=><article key={r.id} className="mt-3 rounded-lg bg-white p-3"><b>{r.appointment.slice(11,16)} · {r.customer}</b><p>{r.issue}</p><small>{r.equipment} · {r.priority}</small></article>)}
      {jobs.map(r=><article key={r.num} className="mt-3 rounded-lg bg-white p-3"><b>{r.num} · {r.cliente}</b><p>{r.detalle}</p><small>{[r.localidad,r.equipo,r.estado].filter(Boolean).join(' · ')}</small></article>)}
      </details>
    })}
    </section>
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
