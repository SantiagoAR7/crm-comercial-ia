import type { DraftEmail, StageSettings } from './board-settings';

export default function SharedRule({ note, emails, titleFor, busy, error, save, close }: {
  note: string;
  emails: DraftEmail[];
  titleFor: (template: string) => string;
  busy: boolean;
  error: string;
  save: (value: StageSettings) => void;
  close: () => void;
}) {
  return <form className="grid gap-4" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const draft = emails.map((email, i) => ({
      template: email.template,
      enabled: data.has(`enabled-${i}`),
      days: Number(data.get(`days-${i}`)),
      months: Number(data.get(`months-${i}`)),
      time: String(data.get(`time-${i}`) || '') || null,
      repeat: Number(data.get(`repeat-${i}`)) || null,
    }));
    save({ note: String(data.get('note') ?? '').trim(), draft });
  }}>
    <label className="text-sm font-medium">Acción o nota del estado
      <input name="note" maxLength={200} defaultValue={note}
        className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" />
    </label>
    {emails.length > 0 && <p className="text-sm text-slate-600">Borrador compartido. Los horarios de envío usan la hora peninsular española.</p>}
    {emails.map((email, i) => <fieldset key={email.template} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-sm">
      <legend className="px-1 font-semibold">{titleFor(email.template)}</legend>
      <label className="col-span-2 flex gap-2"><input type="checkbox" name={`enabled-${i}`} defaultChecked={email.enabled} /> Incluir en el borrador</label>
      <label>Días desde la entrada<input name={`days-${i}`} type="number" min={0} max={365} required defaultValue={email.days} className="block w-full rounded border p-2" /></label>
      <label>Meses desde la entrada<input name={`months-${i}`} type="number" min={0} max={24} required defaultValue={email.months} className="block w-full rounded border p-2" /></label>
      <label>Hora fija<input name={`time-${i}`} type="time" defaultValue={email.time ?? ''} className="block w-full rounded border p-2" /></label>
      <label>Repetir cada (días)<input name={`repeat-${i}`} type="number" min={1} max={365} defaultValue={email.repeat ?? ''} className="block w-full rounded border p-2" /></label>
    </fieldset>)}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <div className="flex gap-3">
      <button disabled={busy} className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Guardar borrador</button>
      <button type="button" onClick={close} className="px-3 py-2 text-sm">Cancelar</button>
    </div>
  </form>;
}
