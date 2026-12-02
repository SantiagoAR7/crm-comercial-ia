import Link from 'next/link';
import { query } from './service-store';
import { linkExpertisOrder } from './service-expertis-link-actions';

const feedback: Record<string, string> = {
  consulta: 'No se pudo verificar la OT en Expertis. Revisa el número o inténtalo de nuevo.',
  guardado: 'OT vinculada al aviso.',
  conflicto: 'El vínculo no se guardó. La OT o el aviso pueden estar ya vinculados.',
};

export default async function ExpertisLink({ notice, result }: { notice: string; result?: string }) {
  const [link] = await query<{ order_number: string }>('service_expertis_links', {
    notice_id: 'eq.' + notice, select: 'order_number', limit: '1',
  });
  return <section id="expertis" className="space-y-3 rounded-xl border bg-white p-5">
    <h3 className="text-lg font-bold">OT de Expertis</h3>
    {result && feedback[result] && <p role="status">{feedback[result]}</p>}
    {link ? <Link className="font-semibold text-blue-900 underline"
      href={'/servicio-tecnico?' + new URLSearchParams({ vista: 'expertis', ot: link.order_number })}>
      Abrir parte y observaciones · {link.order_number}
    </Link> : <form action={linkExpertisOrder} className="space-y-3">
      <input type="hidden" name="notice" value={notice} />
      <label className="block">Número de OT existente
        <input name="order" required maxLength={40} className="mt-1 block w-full rounded-lg border p-2" />
      </label>
      <button className="rounded-lg bg-blue-950 px-3 py-2 font-semibold text-white">Verificar y vincular</button>
    </form>}
  </section>;
}
