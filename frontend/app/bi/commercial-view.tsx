'use client';

import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Columns3, FolderOpen, Search, X } from 'lucide-react';

type Account = {
  companyId: string;
  businessName?: string;
  city?: string;
  createdAt?: string;
  customerCode?: string;
  activities: number;
  opportunities: number;
  commercialActivities?: number;
  observations?: string;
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

type Responsible = { operatorId: string; operatorName?: string; teamLead?: boolean };
type AccountOpportunity = { opportunityId: string; opportunityDate?: string; operatorId?: string; operatorName?: string; product?: string; statusId?: string; statusDescription?: string; amount?: number; offerId?: string; offerNumber?: string; description?: string };
type Pagination = { page: number; pageSize: number; total: number; pages: number };
type AccountDetail = { account: Account; activities: Activity[]; responsibles: Responsible[]; opportunities: AccountOpportunity[]; pagination?: Pagination };

type ColumnSpec<T> = {
  key: string;
  label: string;
  value: (row: T) => unknown;
  render?: (row: T) => ReactNode;
  className?: string;
};

function displayText(value: unknown) {
  return value === null || value === undefined || value === '' ? 'Sin dato' : String(value);
}

function ColumnToolbar<T>({ columns, visible, onChange }: { columns: ColumnSpec<T>[]; visible: string[]; onChange: (keys: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
        <Columns3 size={17} /> Columnas {visible.length}/{columns.length}
      </button>
      {open && <div className="absolute right-0 z-30 mt-2 max-h-96 w-72 overflow-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Columnas visibles</p>
          <button type="button" onClick={() => onChange(columns.map((column) => column.key))} className="text-xs font-bold text-sky-700">Mostrar todas</button>
        </div>
        {columns.map((column) => {
          const checked = visible.includes(column.key);
          return <button key={column.key} type="button" onClick={() => onChange(checked ? visible.filter((key) => key !== column.key) : [...visible, column.key])} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-50">
            <span className={`grid h-5 w-5 place-items-center rounded border ${checked ? 'border-sky-700 bg-sky-700 text-white' : 'border-slate-300'}`}>{checked && <Check size={14} />}</span>{column.label}
          </button>;
        })}
      </div>}
    </div>
  );
}

function usePersistentColumns<T>(storageKey: string, columns: ColumnSpec<T>[]) {
  const all = useMemo(() => columns.map((column) => column.key), [columns]);
  const [visible, setVisible] = useState<string[]>(all);
  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(stored)) {
        const valid = stored.filter((key): key is string => typeof key === 'string' && all.includes(key));
        if (valid.length) setVisible(valid);
      }
    } catch { /* Prefer the complete default when browser storage is unavailable. */ }
  }, [all, storageKey]);
  const update = useCallback((keys: string[]) => {
    const valid = keys.filter((key) => all.includes(key));
    setVisible(valid.length ? valid : all);
    try { window.localStorage.setItem(storageKey, JSON.stringify(valid.length ? valid : all)); } catch { /* Non-critical preference. */ }
  }, [all, storageKey]);
  return [visible, update] as const;
}

function filterQuery(filters: Record<string, string>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value.trim()) params.set(`filter_${key}`, value.trim());
  return params;
}

function PaginationControls({ pagination, loading, onPage }: { pagination: Pagination; loading: boolean; onPage: (page: number) => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
    <span>{loading && pagination.total === 0 ? 'Cargando datos de Expertis…' : `${pagination.total.toLocaleString('es-ES')} resultados · página ${pagination.total ? pagination.page + 1 : 0} de ${pagination.pages}`}</span>
    <div className="flex gap-2"><button type="button" disabled={loading || pagination.page <= 0} onClick={() => onPage(pagination.page - 1)} className="rounded-lg border bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Anterior</button><button type="button" disabled={loading || pagination.page + 1 >= pagination.pages} onClick={() => onPage(pagination.page + 1)} className="rounded-lg border bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Siguiente</button></div>
  </div>;
}

function FilterCell({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <th className="px-2 pb-2"><input aria-label={`Filtrar ${label}`} value={value || ''} onChange={(event) => onChange(event.target.value)} placeholder="Filtrar…" className="w-full min-w-28 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium normal-case text-slate-700 outline-none focus:border-sky-500" /></th>;
}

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

const activityColumns: ColumnSpec<Activity>[] = [
  { key: 'activityDate', label: 'Fecha', value: (row) => row.activityDate, render: (row) => shortDate(row.activityDate), className: 'whitespace-nowrap' },
  { key: 'createdAt', label: 'Fecha alta', value: (row) => row.createdAt, render: (row) => shortDate(row.createdAt), className: 'whitespace-nowrap' },
  { key: 'companyId', label: 'Cuenta', value: (row) => row.companyId, className: 'font-semibold' },
  { key: 'accountDescription', label: 'Desc. cuenta', value: (row) => row.accountDescription },
  { key: 'operatorDescription', label: 'Desc. operario', value: (row) => row.operatorDescription },
  { key: 'productDescription', label: 'Desc. producto', value: (row) => row.productDescription },
  { key: 'campaignDescription', label: 'Desc. campaña', value: (row) => row.campaignDescription },
  { key: 'activityTypeDescription', label: 'Desc. tipo actividad', value: (row) => row.activityTypeDescription },
  { key: 'activityStatusDescription', label: 'Desc. situación actividad', value: (row) => row.activityStatusDescription },
  { key: 'activityTime', label: 'Hora', value: (row) => row.activityTime, render: (row) => row.activityTime ? new Date(row.activityTime).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'Sin hora', className: 'whitespace-nowrap' },
  { key: 'description', label: 'Texto', value: (row) => `${row.description || ''} ${row.mentionedOfferNumber || ''}`, className: 'max-w-md whitespace-pre-wrap' },
  { key: 'businessName', label: 'Razón social', value: (row) => row.businessName },
  { key: 'city', label: 'Población', value: (row) => row.city },
  { key: 'mentionedOfferNumber', label: 'Oferta vinculada', value: (row) => row.mentionedOfferNumber },
];

const accountOpportunityColumns: ColumnSpec<AccountOpportunity>[] = [
  { key: 'opportunityId', label: 'Oportunidad', value: (row) => row.opportunityId, className: 'font-semibold' },
  { key: 'opportunityDate', label: 'Fecha', value: (row) => row.opportunityDate, render: (row) => shortDate(row.opportunityDate), className: 'whitespace-nowrap' },
  { key: 'operatorName', label: 'Comercial', value: (row) => row.operatorName || row.operatorId },
  { key: 'product', label: 'Producto', value: (row) => row.product },
  { key: 'statusDescription', label: 'Estado', value: (row) => row.statusDescription || row.statusId },
  { key: 'offerNumber', label: 'Oferta', value: (row) => row.offerNumber },
  { key: 'amount', label: 'Importe', value: (row) => row.amount, render: (row) => money(row.amount), className: 'font-semibold' },
  { key: 'description', label: 'Texto', value: (row) => row.description, className: 'max-w-md whitespace-pre-wrap' },
];

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <Search size={17} className="text-slate-400" />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full bg-transparent text-sm outline-none" />
      {value && <button type="button" aria-label="Limpiar búsqueda" onClick={() => onChange('')}><X size={16} /></button>}
    </label>
  );
}

function ActivityList({ detail: initialDetail, loading: parentLoading, focusOfferId }: { detail?: AccountDetail; loading: boolean; focusOfferId?: string }) {
  const [tab, setTab] = useState<'general' | 'activities' | 'opportunities'>(focusOfferId ? 'opportunities' : 'general');
  const [visibleColumns, setVisibleColumns] = usePersistentColumns('davofrio-bi-activity-columns', activityColumns);
  const [visibleOpportunityColumns, setVisibleOpportunityColumns] = usePersistentColumns('davofrio-bi-account-opportunity-columns', accountOpportunityColumns);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [opportunitySearch, setOpportunitySearch] = useState('');
  const [opportunityFilters, setOpportunityFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState(initialDetail);
  const [loading, setLoading] = useState(parentLoading);
  const [error, setError] = useState('');

  useEffect(() => { setDetail(initialDetail); setPage(0); setSearch(''); setFilters({}); setOpportunitySearch(''); setOpportunityFilters({}); setTab(focusOfferId ? 'opportunities' : 'general'); }, [focusOfferId, initialDetail?.account.companyId]);
  useEffect(() => {
    if (!initialDetail?.account.companyId) return;
    if (page === 0 && !search.trim() && !Object.values(filters).some((value) => value.trim()) && initialDetail) { setDetail(initialDetail); setLoading(parentLoading); return; }
    const timeout = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const params = filterQuery(filters); params.set('search', search); params.set('page', String(page)); params.set('pageSize', '50');
        if (focusOfferId) params.set('focusOfferId', focusOfferId);
        const payload = await getPayload<AccountDetail>(`/api/bi/commercial/accounts/${encodeURIComponent(initialDetail.account.companyId)}/activities?${params}`);
        setDetail({ ...payload.data, pagination: payload.pagination });
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las actividades.'); }
      finally { setLoading(false); }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [filters, focusOfferId, initialDetail, page, parentLoading, search]);

  if (loading && !detail) return <p className="p-5 text-sm text-slate-500">Consultando actividades…</p>;
  if (!detail) return null;

  const linkedActivities = focusOfferId
    ? detail.activities.filter((activity) => String(activity.mentionedOfferId || '') === String(focusOfferId))
    : [];
  const orderedActivities = focusOfferId
    ? [...linkedActivities, ...detail.activities.filter((activity) => String(activity.mentionedOfferId || '') !== String(focusOfferId))]
    : detail.activities;
  const activities = orderedActivities;
  const columns = activityColumns.filter((column) => visibleColumns.includes(column.key));
  const opportunityColumns = accountOpportunityColumns.filter((column) => visibleOpportunityColumns.includes(column.key));
  const normalizedOpportunitySearch = opportunitySearch.trim().toLocaleLowerCase('es');
  const opportunities = detail.opportunities.filter((opportunity) => {
    const matchesGeneral = !normalizedOpportunitySearch || accountOpportunityColumns.some((column) => displayText(column.value(opportunity)).toLocaleLowerCase('es').includes(normalizedOpportunitySearch));
    const matchesColumns = Object.entries(opportunityFilters).every(([key, value]) => {
      if (!value.trim()) return true;
      const column = accountOpportunityColumns.find((candidate) => candidate.key === key);
      return column ? displayText(column.value(opportunity)).toLocaleLowerCase('es').includes(value.trim().toLocaleLowerCase('es')) : true;
    });
    return matchesGeneral && matchesColumns;
  });

  return (
    <div className="border-t border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">{detail.account.businessName || detail.account.companyId}</p>
          <p className="text-xs text-slate-500">Empresa {detail.account.companyId} · Cliente {detail.account.customerCode || 'sin código'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {focusOfferId && <span className={`rounded-full px-3 py-1 text-xs font-bold ${linkedActivities.length ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{linkedActivities.length ? `${linkedActivities.length} vinculada${linkedActivities.length === 1 ? '' : 's'} a la oferta` : 'Sin actividad vinculada a la oferta'}</span>}
          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">{detail.account.activities ?? detail.pagination?.total ?? detail.activities.length} actividades</span>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">{detail.account.commercialActivities ?? 0} con comercial</span>
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800">{detail.account.opportunities ?? detail.opportunities.length} oportunidades</span>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-200">
        {([['general', 'Datos generales'], ['activities', 'Actividades'], ['opportunities', 'Oportunidades']] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setTab(key)} className={`border-b-2 px-4 py-3 text-sm font-bold ${tab === key ? 'border-sky-700 text-sky-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>)}
      </div>
      {tab === 'general' && <div className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Observaciones de la cuenta</p>
          <TextValue value={detail.account.observations} />
        </article>
        <article className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Comerciales responsables</p>
          {detail.responsibles.length ? <ul className="mt-2 space-y-2 text-sm">{detail.responsibles.map((responsible) => <li key={responsible.operatorId} className="flex items-center justify-between gap-2"><span className="font-semibold">{responsible.operatorName || responsible.operatorId}</span>{responsible.teamLead && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Responsable</span>}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Sin comercial responsable asignado.</p>}
        </article>
      </div>}
      {tab === 'opportunities' && <article className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3"><p className="font-bold">Oportunidades asignadas</p><p className="text-xs text-slate-500">Incluye oportunidades con y sin oferta comercial.</p></div>
        <div className="grid gap-3 border-b border-slate-200 p-3 md:grid-cols-[1fr_auto]"><SearchBox value={opportunitySearch} onChange={setOpportunitySearch} placeholder="Buscar en todas las columnas de oportunidades" /><ColumnToolbar columns={accountOpportunityColumns} visible={visibleOpportunityColumns} onChange={setVisibleOpportunityColumns} /></div>
        {detail.opportunities.length ? <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr>{opportunityColumns.map((column) => <th key={column.key} className="px-3 py-2">{column.label}</th>)}</tr><tr>{opportunityColumns.map((column) => <FilterCell key={column.key} label={column.label} value={opportunityFilters[column.key] || ''} onChange={(value) => setOpportunityFilters((current) => ({ ...current, [column.key]: value }))} />)}</tr></thead><tbody className="divide-y divide-slate-100">{opportunities.map((opportunity) => <tr key={opportunity.opportunityId} className={focusOfferId && String(opportunity.offerId || '') === String(focusOfferId) ? 'bg-emerald-50' : ''}>{opportunityColumns.map((column) => <td key={column.key} className={`px-3 py-2 ${column.className || ''}`}>{column.render ? column.render(opportunity) : displayText(column.value(opportunity))}</td>)}</tr>)}{opportunities.length === 0 && <tr><td colSpan={opportunityColumns.length} className="px-4 py-5 text-slate-500">No hay oportunidades que coincidan con los filtros.</td></tr>}</tbody></table></div> : <p className="p-4 text-sm text-slate-500">Esta cuenta todavía no tiene oportunidades.</p>}
      </article>}
      {tab === 'activities' && <>
      <div className="mb-3 grid gap-3 md:grid-cols-[1fr_auto]">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(0); }} placeholder="Buscar en todas las columnas de actividades" />
        <ColumnToolbar columns={activityColumns} visible={visibleColumns} onChange={setVisibleColumns} />
      </div>
      <div className="max-h-[38rem] overflow-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-max text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100 text-left text-xs font-bold uppercase text-slate-600">
            <tr><th className="px-3 py-3">Seleccionar</th>{columns.map((column) => <th key={column.key} className="px-3 py-3">{column.label}</th>)}</tr>
            <tr><th /><>{columns.map((column) => <FilterCell key={column.key} label={column.label} value={filters[column.key] || ''} onChange={(value) => setFilters((current) => ({ ...current, [column.key]: value }))} />)}</></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activities.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-5 text-slate-500">No hay actividades que coincidan con los filtros.</td></tr>}
            {activities.map((activity) => {
              const isLinked = Boolean(focusOfferId) && String(activity.mentionedOfferId || '') === String(focusOfferId);
              return (
              <tr key={activity.activityId} className={`align-top ${isLinked ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : 'hover:bg-slate-50'}`}>
                <td className="px-3 py-3 text-center"><input type="checkbox" aria-label={`Seleccionar actividad ${activity.activityId}`} /></td>
                {columns.map((column) => <td key={column.key} className={`px-3 py-3 ${column.className || ''}`}>{column.key === 'description' ? <>{activity.description || 'Sin información'}{activity.mentionedOfferNumber && <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${isLinked ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900'}`}>{isLinked ? 'Actividad vinculada · ' : 'Oferta · '}{activity.mentionedOfferNumber}</span>}</> : column.render ? column.render(activity) : displayText(column.value(activity))}</td>)}
              </tr>
            );})}
          </tbody>
        </table>
      </div>
      {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <PaginationControls pagination={detail.pagination || { page: 0, pageSize: 50, total: detail.activities.length, pages: detail.activities.length ? 1 : 0 }} loading={loading} onPage={setPage} />
      </>}
    </div>
  );
}

async function getPayload<T>(url: string): Promise<{ data: T; pagination?: Pagination }> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.detail || body.error || 'No se pudo completar la consulta.');
  return body;
}

export function AccountsActivitiesView() {
  const [search, setSearch] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 0, pageSize: 50, total: 0, pages: 0 });
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState('');
  const [detail, setDetail] = useState<AccountDetail>();
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const accountColumns = useMemo<ColumnSpec<Account>[]>(() => [
    { key: 'businessName', label: 'Cuenta', value: (row) => `${row.businessName || ''} ${row.companyId || ''}`, render: (row) => <><p className="font-semibold text-slate-900">{row.businessName || 'Sin razón social'}</p><p className="text-xs text-slate-500">{row.companyId}</p></> },
    { key: 'customerCode', label: 'Código cliente', value: (row) => row.customerCode },
    { key: 'city', label: 'Población', value: (row) => row.city },
    { key: 'createdAt', label: 'Alta', value: (row) => row.createdAt, render: (row) => shortDate(row.createdAt) },
    { key: 'activity', label: 'Actividad', value: (row) => `${row.activities} ${row.opportunities}`, render: (row) => <><span className="font-semibold">{row.activities}</span> actividades · {row.opportunities} oportunidades</> },
  ], []);
  const [visibleColumns, setVisibleColumns] = usePersistentColumns('davofrio-bi-account-columns', accountColumns);
  const [filters, setFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = filterQuery(filters); params.set('search', search); params.set('page', String(page)); params.set('pageSize', '50');
        const payload = await getPayload<Account[]>(`/api/bi/commercial/accounts?${params}`);
        setAccounts(payload.data);
        setPagination(payload.pagination || { page, pageSize: 50, total: payload.data.length, pages: payload.data.length ? 1 : 0 });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error desconocido.');
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [filters, page, search]);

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
      const payload = await getPayload<AccountDetail>(`/api/bi/commercial/accounts/${encodeURIComponent(companyId)}/activities?page=0&pageSize=50`);
      setDetail({ ...payload.data, pagination: payload.pagination });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error desconocido.');
    } finally {
      setDetailLoading(false);
    }
  }, [openId]);

  const columns = accountColumns.filter((column) => visibleColumns.includes(column.key));
  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(0); }} placeholder="Buscar razón social, empresa, cliente o población" />
        <ColumnToolbar columns={accountColumns} visible={visibleColumns} onChange={setVisibleColumns} />
        <p className="text-sm font-semibold text-slate-500">{loading ? 'Consultando…' : `${accounts.length} de ${pagination.total} cuentas`}</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
              <tr><th className="px-4 py-3">Expediente</th>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr>
              <tr><th /><>{columns.map((column) => <FilterCell key={column.key} label={column.label} value={filters[column.key] || ''} onChange={(value) => { setFilters((current) => ({ ...current, [column.key]: value })); setPage(0); }} />)}</></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && accounts.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-6 text-center font-semibold text-slate-500">Cargando cuentas desde Expertis…</td></tr>}
              {!loading && accounts.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-5 text-slate-500">No hay resultados para estos filtros.</td></tr>}
              {accounts.map((account) => (
                <tr key={account.companyId} className="group hover:bg-slate-50">
                  <td className="px-4 py-3"><button type="button" onClick={() => openAccount(account.companyId)} className="inline-flex items-center gap-2 rounded-lg p-2 text-sky-700 hover:bg-sky-50" aria-label={`Abrir expediente ${account.businessName}`}><FolderOpen size={18} />{openId === account.companyId ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
                  {columns.map((column) => <td key={column.key} className="px-4 py-3">{column.render ? column.render(account) : displayText(column.value(account))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {openId && <ActivityList detail={detail} loading={detailLoading} />}
        <PaginationControls pagination={pagination} loading={loading} onPage={(next) => { setOpenId(''); setDetail(undefined); setPage(next); }} />
      </div>
    </section>
  );
}

export function OpportunitiesView() {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 0, pageSize: 50, total: 0, pages: 0 });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Opportunity>();
  const [accountDetail, setAccountDetail] = useState<AccountDetail>();
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const opportunityColumns = useMemo<ColumnSpec<Opportunity>[]>(() => [
    { key: 'companyId', label: 'ID empresa', value: (row) => row.companyId, className: 'font-semibold' },
    { key: 'opportunityDate', label: 'Fecha', value: (row) => row.opportunityDate, render: (row) => shortDate(row.opportunityDate), className: 'whitespace-nowrap' },
    { key: 'account', label: 'Cuenta', value: (row) => `${row.account || row.businessName || ''} ${row.offerNumber || ''}`, render: (row) => <><p className="font-semibold">{row.account || row.businessName || 'Sin dato'}</p>{row.offerNumber && <p className="text-xs font-semibold text-sky-700">Oferta {row.offerNumber}</p>}</> },
    { key: 'product', label: 'Producto', value: (row) => row.product },
    { key: 'seller', label: 'Vendedor', value: (row) => row.seller },
    { key: 'opportunityStatus', label: 'ID estado venta', value: (row) => row.opportunityStatus },
    { key: 'opportunityStatusDescription', label: 'Estado venta', value: (row) => row.opportunityStatusDescription },
    { key: 'amount', label: 'Importe', value: (row) => row.amount, render: (row) => money(row.amount), className: 'font-semibold' },
    { key: 'probability', label: 'Probabilidad', value: (row) => row.probability, render: (row) => `${Number(row.probability || 0).toLocaleString('es-ES', { maximumFractionDigits: 1 })}%` },
    { key: 'advanceAmount', label: 'Imp. avance', value: (row) => row.advanceAmount, render: (row) => money(row.advanceAmount), className: 'font-semibold' },
    { key: 'lossReason', label: 'Motivo pérdida', value: (row) => row.lossReason },
    { key: 'offerNumber', label: 'N.º oferta', value: (row) => row.offerNumber },
  ], []);
  const [visibleColumns, setVisibleColumns] = usePersistentColumns('davofrio-bi-opportunity-columns', opportunityColumns);
  const [filters, setFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = filterQuery(filters); params.set('search', search); params.set('page', String(page)); params.set('pageSize', '50');
        const payload = await getPayload<Opportunity[]>(`/api/bi/commercial/opportunities?${params}`);
        setRows(payload.data);
        setPagination(payload.pagination || { page, pageSize: 50, total: payload.data.length, pages: payload.data.length ? 1 : 0 });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error desconocido.');
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [filters, page, search]);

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
      const params = new URLSearchParams({ page: '0', pageSize: '50' });
      if (row.offerId) params.set('focusOfferId', row.offerId);
      const payload = await getPayload<AccountDetail>(`/api/bi/commercial/accounts/${encodeURIComponent(row.companyId)}/activities?${params}`);
      setAccountDetail({ ...payload.data, pagination: payload.pagination });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error desconocido.');
    } finally {
      setActivitiesLoading(false);
    }
  }

  const columns = opportunityColumns.filter((column) => visibleColumns.includes(column.key));
  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(0); }} placeholder="Buscar oportunidad, oferta, cliente o cuenta" />
        <ColumnToolbar columns={opportunityColumns} visible={visibleColumns} onChange={setVisibleColumns} />
        <p className="text-sm font-semibold text-slate-500">{loading ? 'Consultando…' : `${rows.length} de ${pagination.total} oportunidades`}</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">Expediente</th>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr><tr><th />{columns.map((column) => <FilterCell key={column.key} label={column.label} value={filters[column.key] || ''} onChange={(value) => { setFilters((current) => ({ ...current, [column.key]: value })); setPage(0); }} />)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-6 text-center font-semibold text-slate-500">Cargando oportunidades desde Expertis…</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-5 text-slate-500">No hay resultados para estos filtros.</td></tr>}
              {rows.map((row) => (
                <tr key={row.opportunityId} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><button type="button" onClick={() => openOpportunity(row)} className="inline-flex items-center gap-2 rounded-lg p-2 text-sky-700 hover:bg-sky-50" aria-label={`Abrir oportunidad ${row.opportunityId}`}><FolderOpen size={18} />{selected?.opportunityId === row.opportunityId ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
                  {columns.map((column) => <td key={column.key} className={`px-4 py-3 ${column.className || ''}`}>{column.render ? column.render(row) : displayText(column.value(row))}</td>)}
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
        <PaginationControls pagination={pagination} loading={loading} onPage={(next) => { setSelected(undefined); setAccountDetail(undefined); setPage(next); }} />
      </div>
    </section>
  );
}
