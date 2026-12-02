'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, FolderOpen, Search, X } from 'lucide-react';

type Account = {
  companyId: string;
  businessName?: string;
  city?: string;
  createdAt?: string;
  customerCode?: string;
  activities: number;
  opportunities: number;
};

type Activity = {
  activityId: string;
  companyId: string;
  activityDate?: string;
  activityTime?: string;
  createdAt?: string;
  description?: string;
  accountDescription?: string;
  operatorDescription?: string;
  productDescription?: string;
  campaignDescription?: string;
  activityTypeDescription?: string;
  activityStatusDescription?: string;
  businessName?: string;
  city?: string;
  mentionedOfferId?: string;
  mentionedOfferNumber?: string;
};

type AccountDetail = { account: Account; activities: Activity[] };

type Opportunity = {
  opportunityId: string;
  companyId: string;
  businessName?: string;
  account?: string;
  city?: string;
  opportunityDate?: string;
  product?: string;
  seller?: string;
  offerId?: string;
  offerNumber?: string;
  offerRevision?: number;
  offerDate?: string;
  customerCode?: string;
  offerDescription?: string;
  offerStatus?: string;
  offerStatusDate?: string;
  validUntil?: string;
  offerObservations?: string;
  internalObservations?: string;
  opportunityStatus?: string;
  opportunityStatusDescription?: string;
  amount?: number;
  probability?: number;
  advanceAmount?: number;
  lossReason?: string;
  statusDate?: string;
  createdAt?: string;
  reason?: string;
  opportunityText?: string;
  accountActivities: number;
};

function shortDate(value?: string) {
  if (!value) return 'Sin fecha';
  return new Date(value).toLocaleDateString('es-ES');
}

function money(value?: number) {
  return Number(value || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function TextValue({ value }: { value?: string }) {
  return <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{value || 'Sin información'}</p>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <Search size={17} className="text-slate-400" />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full bg-transparent text-sm outline-none" />
      {value && <button type="button" aria-label="Limpiar búsqueda" onClick={() => onChange('')}><X size={16} /></button>}
    </label>
  );
}

function ActivityList({ detail, loading, focusOfferId }: { detail?: AccountDetail; loading: boolean; focusOfferId?: string }) {
  if (loading) return <p className="p-5 text-sm text-slate-500">Consultando actividades…</p>;
  if (!detail) return null;

  const linkedActivities = focusOfferId
    ? detail.activities.filter((activity) => String(activity.mentionedOfferId || '') === String(focusOfferId))
    : [];
  const activities = focusOfferId
    ? [...linkedActivities, ...detail.activities.filter((activity) => String(activity.mentionedOfferId || '') !== String(focusOfferId))]
    : detail.activities;

  return (
    <div className="border-t border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">{detail.account.businessName || detail.account.companyId}</p>
          <p className="text-xs text-slate-500">Empresa {detail.account.companyId} · Cliente {detail.account.customerCode || 'sin código'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {focusOfferId && <span className={`rounded-full px-3 py-1 text-xs font-bold ${linkedActivities.length ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{linkedActivities.length ? `${linkedActivities.length} vinculada${linkedActivities.length === 1 ? '' : 's'} a la oferta` : 'Sin actividad vinculada a la oferta'}</span>}
          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">{detail.activities.length} actividades de la cuenta</span>
        </div>
      </div>
      <div className="max-h-[38rem] overflow-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-[150rem] text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100 text-left text-xs font-bold uppercase text-slate-600">
            <tr><th className="px-3 py-3">Fecha</th><th className="px-3 py-3">Fecha alta</th><th className="px-3 py-3">Seleccionar</th><th className="px-3 py-3">Cuenta</th><th className="px-3 py-3">Desc. cuenta</th><th className="px-3 py-3">Desc. operario</th><th className="px-3 py-3">Desc. producto</th><th className="px-3 py-3">Desc. campaña</th><th className="px-3 py-3">Desc. tipo actividad</th><th className="px-3 py-3">Desc. situación actividad</th><th className="px-3 py-3">Hora</th><th className="px-3 py-3">Texto</th><th className="px-3 py-3">Razón social</th><th className="px-3 py-3">Población</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {detail.activities.length === 0 && <tr><td colSpan={14} className="px-4 py-5 text-slate-500">Esta cuenta no tiene actividades.</td></tr>}
            {activities.map((activity) => {
              const isLinked = Boolean(focusOfferId) && String(activity.mentionedOfferId || '') === String(focusOfferId);
              return (
              <tr key={activity.activityId} className={`align-top ${isLinked ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : 'hover:bg-slate-50'}`}>
                <td className="px-3 py-3 whitespace-nowrap">{shortDate(activity.activityDate)}</td>
                <td className="px-3 py-3 whitespace-nowrap">{shortDate(activity.createdAt)}</td>
                <td className="px-3 py-3 text-center"><input type="checkbox" aria-label={`Seleccionar actividad ${activity.activityId}`} /></td>
                <td className="px-3 py-3 font-semibold">{activity.companyId}</td>
                <td className="px-3 py-3">{activity.accountDescription || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.operatorDescription || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.productDescription || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.campaignDescription || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.activityTypeDescription || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.activityStatusDescription || 'Sin dato'}</td>
                <td className="px-3 py-3 whitespace-nowrap">{activity.activityTime ? new Date(activity.activityTime).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'Sin hora'}</td>
                <td className="max-w-md px-3 py-3 whitespace-pre-wrap">{activity.description || 'Sin información'}{activity.mentionedOfferNumber && <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${isLinked ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900'}`}>{isLinked ? 'Actividad vinculada · ' : 'Oferta · '}{activity.mentionedOfferNumber}</span>}</td>
                <td className="px-3 py-3">{activity.businessName || 'Sin dato'}</td>
                <td className="px-3 py-3">{activity.city || 'Sin dato'}</td>
              </tr>
            );})}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function getJson(url: string) {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.detail || body.error || 'No se pudo completar la consulta.');
  return body.data;
}

export function AccountsActivitiesView() {
  const [search, setSearch] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [openId, setOpenId] = useState('');
  const [detail, setDetail] = useState<AccountDetail>();
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        setAccounts(await getJson(`/api/bi/commercial/accounts?search=${encodeURIComponent(search)}&limit=75`));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error desconocido.');
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const openAccount = useCallback(async (companyId: string) => {
    if (openId === companyId) {
      setOpenId('');
      setDetail(undefined);
      return;
    }
    setOpenId(companyId);
    setDetail(undefined);
    setDetailLoading(true);
    try {
      setDetail(await getJson(`/api/bi/commercial/accounts/${encodeURIComponent(companyId)}/activities`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error desconocido.');
    } finally {
      setDetailLoading(false);
    }
  }, [openId]);

  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar razón social, empresa, cliente o población" />
        <p className="text-sm font-semibold text-slate-500">{loading ? 'Consultando…' : `${accounts.length} cuentas`}</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
              <tr><th className="px-4 py-3">Expediente</th><th className="px-4 py-3">Cuenta</th><th className="px-4 py-3">Código cliente</th><th className="px-4 py-3">Población</th><th className="px-4 py-3">Alta</th><th className="px-4 py-3">Actividad</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading && accounts.length === 0 && <tr><td colSpan={6} className="px-4 py-5 text-slate-500">No hay resultados.</td></tr>}
              {accounts.map((account) => (
                <tr key={account.companyId} className="group hover:bg-slate-50">
                  <td className="px-4 py-3"><button type="button" onClick={() => openAccount(account.companyId)} className="inline-flex items-center gap-2 rounded-lg p-2 text-sky-700 hover:bg-sky-50" aria-label={`Abrir expediente ${account.businessName}`}><FolderOpen size={18} />{openId === account.companyId ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
                  <td className="px-4 py-3"><p className="font-semibold text-slate-900">{account.businessName || 'Sin razón social'}</p><p className="text-xs text-slate-500">{account.companyId}</p></td>
                  <td className="px-4 py-3">{account.customerCode || 'Sin código'}</td>
                  <td className="px-4 py-3">{account.city || 'Sin población'}</td>
                  <td className="px-4 py-3">{shortDate(account.createdAt)}</td>
                  <td className="px-4 py-3"><span className="font-semibold">{account.activities}</span> actividades · {account.opportunities} oportunidades</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {openId && <ActivityList detail={detail} loading={detailLoading} />}
      </div>
    </section>
  );
}

export function OpportunitiesView() {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [selected, setSelected] = useState<Opportunity>();
  const [accountDetail, setAccountDetail] = useState<AccountDetail>();
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        setRows(await getJson(`/api/bi/commercial/opportunities?search=${encodeURIComponent(search)}&limit=75`));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error desconocido.');
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  async function openOpportunity(row: Opportunity) {
    if (selected?.opportunityId === row.opportunityId) {
      setSelected(undefined);
      setAccountDetail(undefined);
      return;
    }
    setSelected(row);
    setAccountDetail(undefined);
    setActivitiesLoading(true);
    try {
      setAccountDetail(await getJson(`/api/bi/commercial/accounts/${encodeURIComponent(row.companyId)}/activities`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error desconocido.');
    } finally {
      setActivitiesLoading(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar oportunidad, oferta, cliente o cuenta" />
        <p className="text-sm font-semibold text-slate-500">{loading ? 'Consultando…' : `${rows.length} oportunidades`}</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">Expediente</th><th className="px-4 py-3">ID empresa</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Cuenta</th><th className="px-4 py-3">Producto</th><th className="px-4 py-3">Vendedor</th><th className="px-4 py-3">ID estado venta</th><th className="px-4 py-3">Estado venta</th><th className="px-4 py-3">Importe</th><th className="px-4 py-3">Probabilidad</th><th className="px-4 py-3">Imp. avance</th><th className="px-4 py-3">Motivo pérdida</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {!loading && rows.length === 0 && <tr><td colSpan={12} className="px-4 py-5 text-slate-500">No hay resultados.</td></tr>}
              {rows.map((row) => (
                <tr key={row.opportunityId} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><button type="button" onClick={() => openOpportunity(row)} className="inline-flex items-center gap-2 rounded-lg p-2 text-sky-700 hover:bg-sky-50" aria-label={`Abrir oportunidad ${row.opportunityId}`}><FolderOpen size={18} />{selected?.opportunityId === row.opportunityId ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
                  <td className="px-4 py-3 font-semibold">{row.companyId}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{shortDate(row.opportunityDate)}</td>
                  <td className="px-4 py-3"><p className="font-semibold">{row.account || row.businessName || 'Sin dato'}</p>{row.offerNumber && <p className="text-xs font-semibold text-sky-700">Oferta {row.offerNumber}</p>}</td>
                  <td className="px-4 py-3">{row.product || 'Sin dato'}</td>
                  <td className="px-4 py-3">{row.seller || 'Sin dato'}</td>
                  <td className="px-4 py-3">{row.opportunityStatus || 'Sin dato'}</td>
                  <td className="px-4 py-3">{row.opportunityStatusDescription || 'Sin dato'}</td>
                  <td className="px-4 py-3 font-semibold">{money(row.amount)}</td>
                  <td className="px-4 py-3">{Number(row.probability || 0).toLocaleString('es-ES', { maximumFractionDigits: 1 })}%</td>
                  <td className="px-4 py-3 font-semibold">{money(row.advanceAmount)}</td>
                  <td className="px-4 py-3">{row.lossReason || 'Sin motivo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {selected && (
          <div className="border-t border-slate-200 bg-slate-50 p-4">
            <div className="grid gap-4 xl:grid-cols-2">
              <article className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Oportunidad {selected.opportunityId}</p>
                <h3 className="mt-2 text-lg font-bold">{selected.businessName || selected.companyId}</h3>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Alta</dt><dd className="font-semibold">{shortDate(selected.createdAt)}</dd></div><div><dt className="text-slate-500">Estado</dt><dd className="font-semibold">{selected.opportunityStatus || 'Sin dato'}</dd></div><div><dt className="text-slate-500">Importe</dt><dd className="font-semibold">{money(selected.amount)}</dd></div><div><dt className="text-slate-500">Actividades cuenta</dt><dd className="font-semibold">{selected.accountActivities}</dd></div></dl>
                <div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Texto de oportunidad</p><TextValue value={selected.opportunityText || selected.reason} /></div>
              </article>
              <article className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Oferta comercial</p>
                {selected.offerNumber ? <><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold text-sky-800">{selected.offerNumber}</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Estado {selected.offerStatus || 'sin dato'}</span></div><p className="mt-1 text-sm font-semibold">{selected.offerDescription || 'Sin descripción'}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Fecha oferta</dt><dd>{shortDate(selected.offerDate)}</dd></div><div><dt className="text-slate-500">Validez</dt><dd>{shortDate(selected.validUntil)}</dd></div><div><dt className="text-slate-500">Cliente</dt><dd>{selected.customerCode || 'Sin código'}</dd></div><div><dt className="text-slate-500">Revisión</dt><dd>{selected.offerRevision ?? 0}</dd></div></dl><div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Observaciones</p><TextValue value={selected.offerObservations} /></div><div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Observaciones internas</p><TextValue value={selected.internalObservations} /></div></> : <p className="mt-3 text-sm text-slate-500">Esta oportunidad todavía no tiene oferta comercial.</p>}
              </article>
            </div>
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white"><div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3"><FolderOpen size={18} className="text-sky-700" /><div><p className="font-bold">Cuenta CRM y actividades</p><p className="text-xs text-slate-500">Relación por empresa {selected.companyId}{selected.offerNumber ? ` · oferta ${selected.offerNumber}` : ''}</p></div></div><ActivityList detail={accountDetail} loading={activitiesLoading} focusOfferId={selected.offerId} /></div>
          </div>
        )}
      </div>
    </section>
  );
}
