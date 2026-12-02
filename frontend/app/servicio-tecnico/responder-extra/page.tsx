import type { Metadata } from 'next';
import { extraMoney } from '../service-extra';
import { getExtraResponse } from '../service-quote-link';
import { respondToExtra } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Presupuesto adicional | Davofrío',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function RespondExtra({ searchParams }: { searchParams: Promise<{ t?: string; r?: string }> }) {
  const { t, r } = await searchParams;
  const data = await getExtraResponse(typeof t === 'string' ? t : undefined);
  return <main className="min-h-screen bg-slate-100 p-4 py-10 text-slate-950">
    <section className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-6">
      <p className="font-bold text-blue-950">DAVOFRÍO</p>
      <h1 className="text-2xl font-bold">Presupuesto adicional</h1>
      {data ? <>
        <p className="whitespace-pre-wrap break-words">{data.extra.description}</p>
        <p className="font-semibold">Importe adicional · {extraMoney.format(data.amount / 100)}</p>
        {data.extra.decision ? <p role="status">Presupuesto {data.extra.decision.outcome === 'accepted' ? 'aceptado' : 'rechazado'}.</p>
          : data.notice.billingReview?.state === 'linked' ? <p>La revisión de este aviso ya terminó. Contacta con Servicio técnico.</p>
          : <form action={respondToExtra} className="space-y-3">
            <input type="hidden" name="token" value={t} />
            {r && <p role="status">El aviso se está actualizando. Vuelve a intentarlo.</p>}
            <div className="flex flex-wrap gap-3">
              <button name="outcome" value="accepted" className="rounded-lg bg-blue-950 px-3 py-2 text-white">Aceptar</button>
              <button name="outcome" value="rejected" className="rounded-lg border px-3 py-2">Rechazar</button>
            </div>
          </form>}
      </> : <p>El enlace de presupuesto no está disponible o ha caducado.</p>}
    </section>
  </main>;
}
