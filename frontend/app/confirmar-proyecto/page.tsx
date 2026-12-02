import type { Metadata } from 'next';
import { clientConfirmation } from '../gestion-estados/client-confirmation';
import { submitProjectConfirmation } from './actions';

export const metadata: Metadata = {
  title: 'Confirmar mi proyecto | Davofrío',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function ConfirmProject({ searchParams }: { searchParams: Promise<{ t?: string; error?: string }> }) {
  const params = await searchParams;
  const token = typeof params.t === 'string' ? params.t : '';
  const status = await clientConfirmation('status', token);
  return <main className="min-h-screen bg-slate-100 px-5 py-12 text-slate-900 sm:py-20">
    <section className="mx-auto max-w-lg overflow-hidden rounded-3xl bg-white shadow-lg">
      <header className="bg-[#172e49] px-7 py-6 text-white">
        <p className="font-semibold">Davofrío</p>
        <h1 className="mt-2 text-2xl font-bold">{status === 'registered' ? 'Hemos recibido tu confirmación' : 'Confirmar mi proyecto'}</h1>
      </header>
      <div className="space-y-4 px-7 py-6">
        {status === 'ready' ? <>
          <p>Confirma que quieres avanzar con tu proyecto. Nuestro equipo revisará tu respuesta y se pondrá en contacto contigo.</p>
          {params.error && <p role="alert" className="text-red-800">No pudimos registrar tu respuesta. Inténtalo de nuevo.</p>}
          <form action={submitProjectConfirmation}>
            <input type="hidden" name="token" value={token} />
            <button className="rounded-lg bg-blue-950 px-5 py-2.5 font-semibold text-white">Confirmar que quiero avanzar</button>
          </form>
        </> : status === 'registered' ? <p>Tu respuesta ya está registrada. Por ahora no tienes que hacer nada más.</p> :
          status === 'unavailable' ? <p>La página no está disponible ahora. Inténtalo de nuevo en unos minutos.</p> :
          <p>Este enlace no está disponible o ha caducado. Puedes contactar con Davofrío en <a className="underline" href="mailto:info@davofrio.com">info@davofrio.com</a>.</p>}
      </div>
    </section>
  </main>;
}
