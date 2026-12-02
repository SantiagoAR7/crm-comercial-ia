import Link from 'next/link';
import { lookupExpertis } from './service-expertis-client';

const card = 'space-y-3 rounded-xl border bg-white p-5';
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
export default async function ServiceExpertis({ ot }: { ot?: string }) {
  const number = typeof ot === 'string' ? ot.trim() : '';
  const { work, error } = number ? await lookupExpertis(number) : {};
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold text-blue-950">Partes de Expertis</h2>
      <Link className="font-semibold text-blue-900 underline" href="/servicio-tecnico?vista=partes-pendientes">Entregas pendientes del CRM</Link>
    </div>
    <form action="/servicio-tecnico" className={card}>
      <input type="hidden" name="vista" value="expertis" />
      <label className="block font-semibold">Número de OT
        <input name="ot" autoComplete="off" required maxLength={40} defaultValue={number.slice(0,40)}
          className="mt-1 block w-full max-w-sm rounded-lg border p-2 font-normal" />
      </label>
      <button className="rounded-lg bg-blue-950 px-3 py-2 font-semibold text-white">Buscar en Expertis</button>
    </form>
    {error && <p role="status" className="rounded-lg bg-amber-50 p-3">{error}</p>}
    {work && <>
      <div className={card}><h3 className="font-bold">{work.order.number}</h3>
        <p>Estado en Expertis · {work.order.status || 'Sin estado'}{work.order.closedOn && ' · Cerrada el ' + work.order.closedOn}</p></div>
      <section className={card}><h3 className="font-bold">Observaciones internas de Expertis</h3>
        <p className="whitespace-pre-wrap break-words">{work.internalNote || 'Sin observaciones internas disponibles.'}</p>
      </section>
      <section className={card}><h3 className="font-bold">Mano de obra</h3>
        {work.labor.length ? <ul className="divide-y">{work.labor.map((line, i) => <li key={i} className="space-y-1 py-2 text-sm">
          <p>{line.date} · Operario {line.operator || 'sin código'}{line.start && ' · ' + line.start}{line.end && ' a ' + line.end}</p>
          {line.time != null && <p>Tiempo registrado en Expertis · {line.time}{line.unit == null ? '' : ' (código de unidad ' + line.unit + ')'}</p>}
          {line.note && <p className="whitespace-pre-wrap break-words">{line.note}</p>}
        </li>)}</ul> : <p>Sin mano de obra registrada.</p>}
      </section>
      <section className={card}><h3 className="font-bold">Materiales</h3>
        {work.materials.length ? <ul className="divide-y">{work.materials.map((line,i) => <li key={i} className="py-2 text-sm">
          <p>{line.description || line.article} · Cantidad {line.quantity}</p>
          {(line.warehouse || line.lot) && <p>{line.warehouse}{line.lot && ' · Lote ' + line.lot}</p>}
        </li>)}</ul> : <p>Sin materiales registrados.</p>}
      </section>
      <section className={card}><h3 className="font-bold">Gastos</h3>
        {work.expenses.length ? <ul className="divide-y">{work.expenses.map((line,i) => <li key={i} className="py-2 text-sm">
          {line.date} · {line.description || 'Gasto'}{line.amount != null && ' · ' + money.format(line.amount)}
        </li>)}</ul> : <p>Sin gastos registrados.</p>}
      </section>
      {work.limited && <p className="text-sm">Se muestran hasta 100 registros por sección.</p>}
    </>}
  </section>;
}
