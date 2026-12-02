import { sendExtraQuote } from './service-delivery-actions';
import { editExtraWork } from './service-extra-actions';
import { extraMoney, extraStatus } from './service-extra';
import { formatWorkTime } from './service-work-time';
import type { ServiceNotice } from './service-store';

const input = 'block w-full rounded-lg border p-2 font-normal';
const button = 'rounded-lg bg-blue-950 px-3 py-2 font-semibold text-white';
const delivery = { sending: 'En proceso', accepted: 'Aceptado por Microsoft', failed: 'Rechazado por el proveedor', unknown: 'Sin confirmación' };

export default function ServiceExtraWork({ notice, technician, result }: { notice: ServiceNotice; technician?: string; result?: string }) {
  const editable = notice.billingReview?.state !== 'linked';
  const extras = notice.extraWork || [];
  if ((!notice.appointment || notice.stage !== 2) && !extras.length) return null;
  const messages: Record<string, string> = {
    guardado: 'Cambios guardados.',
    datos: 'Revisa la descripción, el importe o la confirmación del destinatario.',
    estado: 'El aviso cambió o este extra ya no admite esta acción.',
    correo: 'El resultado del correo quedó sin confirmar. Revisa el historial.',
  };

  return <section id="extras" className="space-y-4 rounded-xl bg-white p-5">
    <h2 className="text-lg font-bold">Trabajo adicional</h2>
    {result && messages[result] && <p role="status">{messages[result]}</p>}
    {editable && notice.appointment && notice.stage === 2 && <form action={editExtraWork} className="space-y-2">
      <input type="hidden" name="notice" value={notice.id} />
      <input type="hidden" name="extraRevision" value={notice.visitRevision || ''} />
      <label className="block font-semibold">Trabajo o pieza adicional detectada
        <textarea name="description" required minLength={3} maxLength={2000} className={input} />
      </label>
      <button className={button}>Registrar hallazgo</button>
    </form>}
    {extras.map(extra => <article key={extra.id} className="space-y-2 rounded-lg border p-3 text-sm">
      <p className="font-semibold">{extraStatus(extra)}{!technician && extra.amount !== undefined && ' · ' + extraMoney.format(extra.amount / 100)}</p>
      <p className="whitespace-pre-wrap break-words">{extra.description}</p>
      <p>{extra.technician} · {formatWorkTime(extra.recordedAt)}</p>
      {extra.decision && <p>{formatWorkTime(extra.decision.at)} · {extra.decision.recipient || extra.decision.name}</p>}
      {!technician && extra.mail && <p>{extra.mail.recipient} · {delivery[extra.mail.state === 'sending' && Date.now() - Date.parse(extra.mail.at) >= 120_000 ? 'unknown' : extra.mail.state]}</p>}
      {!technician && editable && !extra.mail && <form action={editExtraWork} className="space-y-2">
        <input type="hidden" name="notice" value={notice.id} />
        <input type="hidden" name="extraId" value={extra.id} />
        <input type="hidden" name="extraRevision" value={notice.visitRevision || ''} />
        <label className="block font-semibold">Importe adicional (€)
          <input name="amount" inputMode="decimal" required maxLength={10} className={input}
            defaultValue={extra.amount === undefined ? '' : (extra.amount / 100).toFixed(2).replace('.', ',')} />
        </label>
        <button className={button}>Guardar presupuesto adicional</button>
      </form>}
      {!technician && editable && extra.amount !== undefined && !extra.decision && (!extra.mail || extra.mail.state === 'failed')
        && <form action={sendExtraQuote} className="space-y-2">
          <input type="hidden" name="notice" value={notice.id} />
          <input type="hidden" name="extraId" value={extra.id} />
          <input type="hidden" name="extraRevision" value={notice.visitRevision || ''} />
          <label className="block font-semibold">Correo del cliente
            <input name="recipient" type="email" required maxLength={254} className={input}
              defaultValue={extra.mail?.recipient || notice.quotes?.at(-1)?.customerDelivery?.recipient} />
          </label>
          <label className="flex gap-2"><input type="checkbox" required name="confirmRecipient" value="yes" /> Confirmo el destinatario y el importe</label>
          <button className={button}>Enviar enlace de aprobación</button>
        </form>}
    </article>)}
  </section>;
}
