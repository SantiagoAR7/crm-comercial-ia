import Link from 'next/link';
import ServicePartsList from './service-parts-list';
import ServicePrintButton from './service-print-button';
import { getNotice } from './service-store';

const base = '/gestion-estados?seccion=servicio-tecnico';

export default async function ServiceReport({ id }: { id?: string }) {
  const notice = id ? await getNotice(id) : null;
  if (!notice || notice.stage !== 3) {
    return <p>El parte estará disponible al cerrar la intervención. <Link href={base} className="underline">Volver a avisos</Link></p>;
  }
  return <div className="min-h-screen bg-slate-100 px-4 py-6 print:min-h-0 print:bg-white print:p-0">
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={base + '&aviso=' + notice.id} className="font-semibold text-blue-900 underline">Volver al aviso</Link>
        <ServicePrintButton />
      </div>
      <article className="space-y-6 rounded-xl bg-white p-5 text-slate-950 sm:p-8 print:p-0">
        <header className="border-b pb-4">
          <p className="font-semibold text-blue-950">Davofrío</p>
          <h1 className="text-2xl font-bold">Parte de trabajo</h1>
          <p className="text-xs text-slate-600">{notice.id}</p>
        </header>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt>Cliente</dt><dd>{notice.customer}</dd>
          <dt>Equipo</dt><dd>{notice.equipment || '—'}</dd>
          <dt>Número de serie</dt><dd>{notice.serial || '—'}</dd>
          <dt>Técnico</dt><dd>{notice.technician}</dd>
          <dt>Visita</dt><dd>{notice.appointment.replace('T', ' ')}</dd>
          <dt>Minutos trabajados</dt><dd>{notice.minutes}</dd>
        </dl>
        <section><h2 className="font-bold">Trabajo realizado</h2><p className="whitespace-pre-wrap break-words">{notice.report}</p></section>
        <section><h2 className="font-bold">Piezas utilizadas</h2><ServicePartsList parts={notice.consumedParts} notes={notice.usedParts} /></section>
        {Boolean(notice.reportPhotos?.length) && <section>
          <h2 className="font-bold">Fotos del trabajo</h2>
          <div className="grid grid-cols-2 gap-3 pt-2">
            {notice.reportPhotos?.map((photo, index) =>
              // eslint-disable-next-line @next/next/no-img-element
              <img key={index} src={photo} alt={`Foto ${index + 1} del trabajo`} className="max-h-60 w-full break-inside-avoid object-contain" />)}
          </div>
        </section>}
        {notice.reportSignature && <section className="break-inside-avoid">
          <h2 className="font-bold">Firma del cliente</h2>
          <p>{notice.reportSigner}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={notice.reportSignature} alt="Firma manuscrita del cliente" className="max-h-28 max-w-full" />
        </section>}
      </article>
    </div>
  </div>;
}
