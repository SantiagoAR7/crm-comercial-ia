'use client';

import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronRight, Columns3, FolderOpen, Search, X } from 'lucide-react';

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
  accountActivities?: number;
  accountOpportunities?: number;
  accountSummary?: string;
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
  observations?: string;
  mentionedOfferId?: string;
  mentionedOfferNumber?: string;
};

type Responsible = { operatorId: string; operatorName?: string; teamLead?: boolean };
type AccountOpportunity = { opportunityId: string; opportunityDate?: string; operatorId?: string; operatorName?: string; product?: string; statusId?: string; statusDescription?: string; amount?: number; offerId?: string; offerNumber?: string; description?: string };
type Pagination = { page: number; pageSize: number; total: number; pages: number };
type AccountDetail = { account: Account; activities: Activity[]; responsibles: Responsible[]; opportunities: AccountOpportunity[]; pagination?: Pagination };
type VendorCalendarItem = Activity & { operatorId?: string };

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
type OfferLine = { lineId: number; manualOrder?: number; articleId?: string; description?: string; customerReference?: string; quantity?: number; unit?: string; price?: number; salePrice?: number; discount1?: number; discount2?: number; discount3?: number; amount?: number; vatAmount?: number; totalWithVat?: number; observations?: string };
type OfferDetail = { summary: Opportunity & { vatAmount?: number; totalWithVat?: number }; lines: OfferLine[] };

function shortDate(value?: string) {
  if (!value) return 'Sin fecha';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return new Date(value).toLocaleDateString('es-ES');
}

function money(value?: number) {
  return Number(value || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function TextValue({ value }: { value?: string }) {
  return <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{value || 'Sin información'}</p>;
}

function TableTextPreview({ value }: { value?: string }) {
  const text = value?.trim();
  const [expanded, setExpanded] = useState(false);
  const isLong = Boolean(text && (text.length > 120 || text.split(/\r?\n/).length > 2));
  if (!text) return <p className="text-sm leading-5 text-slate-500">Sin dato</p>;
  return (
    <div className="max-w-full">
      <p className={`${expanded ? 'whitespace-pre-wrap' : 'line-clamp-2 whitespace-normal'} max-w-full text-sm leading-5 text-slate-700`}>
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 text-xs font-bold text-sky-700 hover:text-sky-900"
        >
          {expanded ? 'Ver menos...' : 'Ver más...'}
        </button>
      )}
    </div>
  );
}

const activityColumns: ColumnSpec<Activity>[] = [
  { key: 'createdAt', label: 'Fecha alta', value: (row) => row.createdAt, render: (row) => shortDate(row.createdAt), className: 'whitespace-nowrap' },
  { key: 'companyId', label: 'Cuenta', value: (row) => row.companyId, className: 'font-semibold' },
  { key: 'accountDescription', label: 'Desc. cuenta', value: (row) => row.accountDescription },
  { key: 'accountSummary', label: 'Actividad / oportunidades', value: (row) => row.accountSummary || `${row.accountActivities || 0} actividades · ${row.accountOpportunities || 0} oportunidades`, className: 'whitespace-nowrap text-xs font-semibold text-slate-600' },
  { key: 'operatorDescription', label: 'Desc. operario', value: (row) => row.operatorDescription },
  { key: 'productDescription', label: 'Desc. producto', value: (row) => row.productDescription },
  { key: 'campaignDescription', label: 'Desc. campaña', value: (row) => row.campaignDescription },
  { key: 'activityTypeDescription', label: 'Desc. tipo actividad', value: (row) => row.activityTypeDescription },
  { key: 'activityStatusDescription', label: 'Desc. situación actividad', value: (row) => row.activityStatusDescription },
  { key: 'activityTime', label: 'Hora', value: (row) => row.activityTime, render: (row) => row.activityTime ? new Date(row.activityTime).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'Sin hora', className: 'whitespace-nowrap' },
  { key: 'description', label: 'Texto', value: (row) => `${row.description || ''} ${row.mentionedOfferNumber || ''}`, render: (row) => <TableTextPreview value={row.description} />, className: 'w-[28rem] min-w-[22rem] max-w-md' },
  { key: 'businessName', label: 'Razón social', value: (row) => row.businessName },
  { key: 'city', label: 'Población', value: (row) => row.city },
  { key: 'observations', label: 'Observaciones', value: (row) => row.observations, render: (row) => <TableTextPreview value={row.observations} />, className: 'w-[30rem] min-w-[24rem] max-w-lg' },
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
  const [selectedOpportunity, setSelectedOpportunity] = useState<AccountOpportunity>();
  const [selectedOfferDetail, setSelectedOfferDetail] = useState<OfferDetail>();
  const [selectedOfferLoading, setSelectedOfferLoading] = useState(false);

  useEffect(() => { setDetail(initialDetail); setPage(0); setSearch(''); setFilters({}); setOpportunitySearch(''); setOpportunityFilters({}); setSelectedOpportunity(undefined); setSelectedOfferDetail(undefined); setTab(focusOfferId ? 'opportunities' : 'general'); }, [focusOfferId, initialDetail?.account.companyId]);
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

  async function openAssignedOpportunity(opportunity: AccountOpportunity) {
    if (selectedOpportunity?.opportunityId === opportunity.opportunityId) {
      setSelectedOpportunity(undefined);
      setSelectedOfferDetail(undefined);
      return;
    }
    setSelectedOpportunity(opportunity);
    setSelectedOfferDetail(undefined);
    if (!opportunity.offerId) return;
    setSelectedOfferLoading(true);
    try {
      const payload = await getPayload<OfferDetail>(`/api/bi/commercial/offers/${encodeURIComponent(opportunity.offerId)}/detail`);
      setSelectedOfferDetail(payload.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo abrir el detalle de la oferta.');
    } finally {
      setSelectedOfferLoading(false);
    }
  }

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
        {detail.opportunities.length ? <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-3 py-2">Detalle</th>{opportunityColumns.map((column) => <th key={column.key} className="px-3 py-2">{column.label}</th>)}</tr><tr><th />{opportunityColumns.map((column) => <FilterCell key={column.key} label={column.label} value={opportunityFilters[column.key] || ''} onChange={(value) => setOpportunityFilters((current) => ({ ...current, [column.key]: value }))} />)}</tr></thead><tbody className="divide-y divide-slate-100">{opportunities.map((opportunity) => <tr key={opportunity.opportunityId} className={focusOfferId && String(opportunity.offerId || '') === String(focusOfferId) ? 'bg-emerald-50' : ''}><td className="px-3 py-2"><button type="button" onClick={() => openAssignedOpportunity(opportunity)} className="rounded-lg px-2 py-1 text-xs font-bold text-sky-800 hover:bg-sky-50">{selectedOpportunity?.opportunityId === opportunity.opportunityId ? 'Cerrar' : 'Ver'}</button></td>{opportunityColumns.map((column) => <td key={column.key} className={`px-3 py-2 ${column.className || ''}`}>{column.render ? column.render(opportunity) : displayText(column.value(opportunity))}</td>)}</tr>)}{opportunities.length === 0 && <tr><td colSpan={opportunityColumns.length + 1} className="px-4 py-5 text-slate-500">No hay oportunidades que coincidan con los filtros.</td></tr>}</tbody></table></div> : <p className="p-4 text-sm text-slate-500">Esta cuenta todavía no tiene oportunidades.</p>}
        {selectedOpportunity && <div className="border-t border-slate-200 bg-slate-50 p-4">
          <div className="grid gap-3 lg:grid-cols-4">
            <div className="rounded-lg border bg-white p-3"><p className="text-xs font-bold uppercase text-slate-500">Oportunidad</p><p className="mt-1 font-bold">{selectedOpportunity.opportunityId}</p></div>
            <div className="rounded-lg border bg-white p-3"><p className="text-xs font-bold uppercase text-slate-500">Oferta</p><p className="mt-1 font-bold">{selectedOpportunity.offerNumber || 'Sin oferta'}</p></div>
            <div className="rounded-lg border bg-white p-3"><p className="text-xs font-bold uppercase text-slate-500">Importe</p><p className="mt-1 font-bold">{money(selectedOfferDetail?.summary.amount ?? selectedOpportunity.amount)}</p></div>
            <div className="rounded-lg border bg-white p-3"><p className="text-xs font-bold uppercase text-slate-500">Estado</p><p className="mt-1 font-bold">{selectedOpportunity.statusDescription || selectedOpportunity.statusId || 'Sin dato'}</p></div>
          </div>
          {selectedOpportunity.offerId && <div className="mt-3 overflow-auto rounded-lg border bg-white"><table className="min-w-max text-sm"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr>{['Artículo', 'Descripción', 'Cantidad', 'Base', 'IVA', 'Total'].map((label) => <th key={label} className="px-3 py-2">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{selectedOfferLoading && <tr><td colSpan={6} className="px-4 py-5 text-slate-500">Consultando oferta…</td></tr>}{!selectedOfferLoading && !selectedOfferDetail?.lines.length && <tr><td colSpan={6} className="px-4 py-5 text-slate-500">No hay líneas para esta oferta.</td></tr>}{selectedOfferDetail?.lines.map((line) => <tr key={line.lineId} className="align-top"><td className="px-3 py-2 font-semibold">{line.articleId || 'Sin artículo'}</td><td className="w-[28rem] px-3 py-2"><TableTextPreview value={line.description || line.observations} /></td><td className="px-3 py-2">{Number(line.quantity || 0).toLocaleString('es-ES')} {line.unit || ''}</td><td className="px-3 py-2 font-semibold">{money(line.amount)}</td><td className="px-3 py-2">{money(line.vatAmount)}</td><td className="px-3 py-2 font-semibold">{money(line.totalWithVat)}</td></tr>)}</tbody></table></div>}
        </div>}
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
              <tr key={activity.activityId} className={`h-16 ${isLinked ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : 'hover:bg-slate-50'}`}>
                <td className="px-3 py-2 text-center align-middle"><input type="checkbox" aria-label={`Seleccionar actividad ${activity.activityId}`} /></td>
                {columns.map((column) => <td key={column.key} className={`px-3 py-2 align-middle ${column.className || ''}`}>{column.key === 'description' ? <div className="flex items-center gap-2"><TableTextPreview value={activity.description || 'Sin información'} />{activity.mentionedOfferNumber && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${isLinked ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900'}`}>{isLinked ? 'Actividad vinculada · ' : 'Oferta · '}{activity.mentionedOfferNumber}</span>}</div> : column.render ? column.render(activity) : displayText(column.value(activity))}</td>)}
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

export function AccountsActivitiesView({ onOpenOpportunities }: { onOpenOpportunities?: (companyId: string) => void }) {
  const [search, setSearch] = useState('');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 0, pageSize: 50, total: 0, pages: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [visibleColumns, setVisibleColumns] = usePersistentColumns('davofrio-bi-main-activity-columns', activityColumns);
  const [filters, setFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = filterQuery(filters); params.set('search', search); params.set('page', String(page)); params.set('pageSize', '50');
        const payload = await getPayload<Activity[]>(`/api/bi/commercial/activities?${params}`);
        setActivities(payload.data);
        setPagination(payload.pagination || { page, pageSize: 50, total: payload.data.length, pages: payload.data.length ? 1 : 0 });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error desconocido.');
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [filters, page, search]);

  const columns = activityColumns.filter((column) => visibleColumns.includes(column.key));
  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(0); }} placeholder="Buscar cuenta, operario, producto, texto, observaciones o población" />
        <ColumnToolbar columns={activityColumns} visible={visibleColumns} onChange={setVisibleColumns} />
        <p className="text-sm font-semibold text-slate-500">{loading ? 'Consultando…' : `${activities.length} de ${pagination.total} actividades`}</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[calc(100vh-18rem)] overflow-auto">
          <table className="min-w-max text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-bold uppercase text-slate-500 shadow-sm">
              <tr>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr>
              <tr>{columns.map((column) => <FilterCell key={column.key} label={column.label} value={filters[column.key] || ''} onChange={(value) => { setFilters((current) => ({ ...current, [column.key]: value })); setPage(0); }} />)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && activities.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-6 text-center font-semibold text-slate-500">Cargando actividades desde Expertis…</td></tr>}
              {!loading && activities.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-5 text-slate-500">No hay resultados para estos filtros.</td></tr>}
              {activities.map((activity) => (
                <tr key={activity.activityId} className="h-16 hover:bg-slate-50">
                  {columns.map((column) => <td key={column.key} className={`px-4 py-2 align-middle ${column.className || ''}`}>{column.key === 'companyId' && onOpenOpportunities ? <button type="button" onClick={() => onOpenOpportunities(activity.companyId)} className="font-bold text-sky-800 underline-offset-4 hover:underline">{activity.companyId}</button> : column.render ? column.render(activity) : displayText(column.value(activity))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationControls pagination={pagination} loading={loading} onPage={setPage} />
      </div>
    </section>
  );
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dateKey(value?: string) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : isoDate(new Date(value));
}

function dateFromIso(value: string) {
  return new Date(`${value}T12:00:00`);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(date.getDate() + days);
  return next;
}

function calendarRange(mode: 'day' | 'week' | 'month', anchor: string) {
  const base = anchor ? dateFromIso(anchor) : new Date();
  const start = new Date(base);
  const end = new Date(base);
  if (mode === 'week') {
    const day = (base.getDay() + 6) % 7;
    start.setDate(base.getDate() - day);
    end.setDate(start.getDate() + 4);
  } else if (mode === 'month') {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1, 0);
  }
  return { start: isoDate(start), end: isoDate(end) };
}

function calendarTime(value?: string) {
  if (!value) return { hour: -1, label: 'Sin hora' };
  const match = String(value).match(/(?:T|\s)?(\d{2}):(\d{2})/);
  if (!match) return { hour: -1, label: 'Sin hora' };
  return { hour: Number(match[1]), label: `${match[1]}:${match[2]}` };
}

const weekDayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function VendorCalendarView({ onOpenOpportunities }: { onOpenOpportunities?: (companyId: string) => void }) {
  const [mode, setMode] = useState<'day' | 'week' | 'month'>('week');
  const [anchor, setAnchor] = useState(isoDate(new Date()));
  const [items, setItems] = useState<VendorCalendarItem[]>([]);
  const [seller, setSeller] = useState('all');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const range = useMemo(() => calendarRange(mode, anchor), [anchor, mode]);

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams(range);
        const payload = await getPayload<VendorCalendarItem[]>(`/api/bi/commercial/vendor-calendar?${params}`);
        setItems(payload.data);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'No se pudo cargar el calendario.');
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [range]);

  const sellers = useMemo(() => Array.from(new Map(items.map((item) => [item.operatorDescription || item.operatorId || 'Sin vendedor', item.operatorDescription || item.operatorId || 'Sin vendedor'])).values()).sort((a, b) => a.localeCompare(b, 'es')), [items]);
  const statuses = useMemo(() => Array.from(new Map(items.map((item) => [item.activityStatusDescription || 'Sin situación', item.activityStatusDescription || 'Sin situación'])).values()).sort((a, b) => a.localeCompare(b, 'es')), [items]);
  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      const sellerMatches = seller === 'all' || (item.operatorDescription || item.operatorId || 'Sin vendedor') === seller;
      const statusMatches = status === 'all' || (item.activityStatusDescription || 'Sin situación') === status;
      return sellerMatches && statusMatches;
    });
  }, [items, seller, status]);
  const grouped = useMemo(() => visibleItems.reduce<Record<string, VendorCalendarItem[]>>((acc, item) => {
    const key = dateKey(item.activityDate) || 'Sin fecha';
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {}), [visibleItems]);
  const days = useMemo(() => {
    const start = dateFromIso(range.start);
    const end = dateFromIso(range.end);
    const result: string[] = [];
    for (let current = start; current <= end; current = addDays(current, 1)) result.push(isoDate(current));
    return result;
  }, [range.end, range.start]);
  const monthDays = useMemo(() => {
    const first = dateFromIso(calendarRange('month', anchor).start);
    const monthRange = calendarRange('month', anchor);
    const monthStart = dateFromIso(monthRange.start);
    const monthEnd = dateFromIso(monthRange.end);
    const offset = (first.getDay() + 6) % 7;
    const result: string[] = [];
    for (let current = monthStart; current <= monthEnd; current = addDays(current, 1)) result.push(isoDate(current));
    return Array.from({ length: offset }, () => '').concat(result);
  }, [anchor]);
  const totalLabel = loading ? 'Consultando calendario…' : `${visibleItems.length} de ${items.length} actividades entre ${shortDate(range.start)} y ${shortDate(range.end)}`;
  const hours = Array.from({ length: 20 }, (_, index) => index);
  const anchorDate = dateFromIso(anchor);
  const monthRange = calendarRange('month', anchor);
  const prevRange = () => setAnchor(isoDate(addDays(dateFromIso(range.start), mode === 'month' ? -1 : mode === 'week' ? -7 : -1)));
  const nextRange = () => setAnchor(isoDate(addDays(dateFromIso(range.start), mode === 'month' ? 32 : mode === 'week' ? 7 : 1)));
  const dayHeader = (date: string) => {
    const parsed = dateFromIso(date);
    return `${weekDayNames[parsed.getDay()]}, ${parsed.getDate()} de ${monthNames[parsed.getMonth()]} de ${parsed.getFullYear()}`;
  };
  const activityCard = (item: VendorCalendarItem, compact = false) => {
    const time = calendarTime(item.activityTime);
    return (
      <button key={item.activityId} type="button" onClick={() => onOpenOpportunities?.(item.companyId)} className={`block w-full rounded-md border border-sky-200 bg-white text-left text-slate-950 shadow-sm hover:border-sky-500 hover:bg-sky-50 ${compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1.5 text-xs'}`}>
        <span className="font-bold text-sky-900">{time.label}</span>
        <span className="ml-1 font-bold">{item.operatorDescription || 'Sin vendedor'}</span>
        <p className="truncate font-semibold text-sky-800">{item.companyId} · {item.accountDescription || item.businessName || 'Sin cuenta'}</p>
        {!compact && <p className="truncate text-slate-700">{item.activityTypeDescription || 'Actividad'} · {item.productDescription || 'Sin producto'} · {item.activityStatusDescription || 'Sin situación'}</p>}
      </button>
    );
  };

  return <section className="space-y-4">
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 bg-[#082b5b] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <CalendarDays size={18} />
          <p className="text-lg font-bold">Calendario Vendedor</p>
        </div>
        <p className="text-sm font-semibold text-blue-100">{totalLabel}</p>
      </div>
      {error && <div className="border-b border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="grid min-h-[45rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 overflow-auto">
          {mode !== 'month' ? (
            <div className="min-w-[68rem]">
              <div className={`sticky top-0 z-20 grid border-b border-slate-200 bg-white ${mode === 'week' ? 'grid-cols-[4.5rem_repeat(5,minmax(12rem,1fr))]' : 'grid-cols-[4.5rem_minmax(18rem,1fr)]'}`}>
                <button type="button" onClick={prevRange} className="border-r border-slate-200 bg-slate-50 px-2 py-1 text-lg font-bold text-[#082b5b] hover:bg-slate-100">‹</button>
                {days.map((date) => <div key={date} className={`border-r border-slate-200 px-3 py-2 text-center text-sm font-semibold ${date === anchor ? 'bg-sky-50 text-[#082b5b]' : 'bg-white text-slate-700'}`}>{dayHeader(date)}</div>)}
                <button type="button" onClick={nextRange} className="absolute right-0 top-0 h-full w-8 bg-slate-50 text-lg font-bold text-[#082b5b] hover:bg-slate-100">›</button>
              </div>
              <div className={`grid ${mode === 'week' ? 'grid-cols-[4.5rem_repeat(5,minmax(12rem,1fr))]' : 'grid-cols-[4.5rem_minmax(18rem,1fr)]'}`}>
                {hours.map((hour) => (
                  <div key={hour} className="contents">
                    <div className="sticky left-0 z-10 flex h-16 items-start justify-end border-b border-r border-slate-200 bg-slate-50 px-2 py-1 text-2xl font-light text-slate-900">
                      <span>{hour}</span><sup className="ml-1 mt-1 text-xs font-semibold">00</sup>
                    </div>
                    {days.map((date) => {
                      const rows = (grouped[date] || []).filter((item) => calendarTime(item.activityTime).hour === hour);
                      return <div key={`${date}-${hour}`} className="min-h-16 border-b border-r border-slate-100 bg-slate-50/40 px-1.5 py-1">
                        <div className="space-y-1">{rows.map((item) => activityCard(item))}</div>
                      </div>;
                    })}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="min-w-[58rem]">
              <div className="grid grid-cols-7 border-b bg-[#082b5b] text-center text-sm font-bold text-white">{['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'].map((day) => <div key={day} className="border-r border-white/10 px-3 py-2">{day}</div>)}</div>
              <div className="grid grid-cols-7">
                {monthDays.map((date, index) => {
                  const rows = date ? grouped[date] || [] : [];
                  return <article key={date || `empty-${index}`} className={`min-h-36 border-b border-r border-slate-100 ${date ? 'bg-slate-50/40' : 'bg-slate-100'}`}>
                    {date && <div className={`border-b px-2 py-1 text-sm font-bold ${date === anchor ? 'bg-sky-100 text-[#082b5b]' : 'bg-white text-slate-700'}`}>{dateFromIso(date).getDate()}</div>}
                    <div className="space-y-1 p-1.5">{rows.slice(0, 5).map((item) => activityCard(item, true))}{rows.length > 5 && <p className="px-1 text-xs font-bold text-slate-500">+{rows.length - 5} más</p>}</div>
                  </article>;
                })}
              </div>
            </div>
          )}
        </div>
        <aside className="border-l border-slate-200 bg-slate-50">
          <div className="border-b border-slate-200 bg-white px-3 py-3 text-sm font-bold text-[#082b5b]">Opciones Calendario</div>
          <div className="space-y-4 p-3">
            <section>
              <p className="mb-1 text-sm font-semibold text-slate-600">Ir a fecha</p>
              <div className="flex gap-2"><input type="date" value={anchor} onChange={(event) => setAnchor(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-sky-500" /><button type="button" onClick={() => setAnchor(anchor)} className="rounded-lg bg-[#082b5b] px-3 py-1.5 text-sm font-bold text-white">IR</button></div>
            </section>
            <section className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <div className="mb-1 flex items-center justify-between rounded-md bg-slate-50 px-2 py-1 text-sm font-bold text-[#082b5b]"><button type="button" onClick={() => setAnchor(isoDate(addDays(dateFromIso(monthRange.start), -1)))}>‹</button><span>{monthNames[anchorDate.getMonth()]} {anchorDate.getFullYear()}</span><button type="button" onClick={() => setAnchor(isoDate(addDays(dateFromIso(monthRange.end), 1)))}>›</button></div>
              <div className="grid grid-cols-7 text-center text-xs font-bold text-slate-500">{['l', 'm', 'm', 'j', 'v', 's', 'd'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
              <div className="mt-1 grid grid-cols-7 gap-0.5 text-center text-xs">{monthDays.map((date, index) => <button key={date || `mini-${index}`} type="button" disabled={!date} onClick={() => date && setAnchor(date)} className={`rounded px-1 py-1 disabled:opacity-0 ${date === anchor ? 'bg-[#082b5b] font-bold text-white' : date && date >= range.start && date <= range.end ? 'bg-sky-50 text-[#082b5b]' : 'text-slate-600 hover:bg-slate-100'}`}>{date ? dateFromIso(date).getDate() : ''}</button>)}</div>
            </section>
            <section className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <p className="mb-2 text-sm font-bold text-slate-700">Ver calendario por</p>
              {([['day', 'Por Día'], ['week', 'Por Semana Laboral'], ['month', 'Por Mes']] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setMode(key)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold ${mode === key ? 'bg-[#082b5b] text-white shadow-sm' : 'text-slate-700 hover:bg-slate-50'}`}><CalendarDays size={16} /> {label}</button>)}
            </section>
            <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <p className="mb-2 text-sm font-bold text-slate-700">Criterios de Selección</p>
              <label className="mb-2 block text-xs font-semibold text-slate-500">Vendedor<select value={seller} onChange={(event) => setSeller(event.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800"><option value="all">Todos</option>{sellers.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
              <label className="block text-xs font-semibold text-slate-500">Situación<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800"><option value="all">Todas</option>{statuses.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
            </section>
          </div>
        </aside>
      </div>
      {!loading && !visibleItems.length && <div className="border-t bg-white p-8 text-center text-sm text-slate-500">No hay actividades programadas para estos criterios en el rango seleccionado.</div>}
    </div>
  </section>;
}

export function OpportunitiesView({ initialCompanyId, onBackToAccounts }: { initialCompanyId?: string; onBackToAccounts?: () => void }) {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 0, pageSize: 50, total: 0, pages: 0 });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Opportunity>();
  const [accountDetail, setAccountDetail] = useState<AccountDetail>();
  const [offerDetail, setOfferDetail] = useState<OfferDetail>();
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [offerLoading, setOfferLoading] = useState(false);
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
    if (!initialCompanyId) return;
    setFilters((current) => ({ ...current, companyId: initialCompanyId }));
    setSearch('');
    setPage(0);
    setSelected(undefined);
    setAccountDetail(undefined);
    setOfferDetail(undefined);
  }, [initialCompanyId]);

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
      setOfferDetail(undefined);
      return;
    }
    setSelected(row);
    setAccountDetail(undefined);
    setOfferDetail(undefined);
    setActivitiesLoading(true);
    setOfferLoading(Boolean(row.offerId));
    try {
      const params = new URLSearchParams({ page: '0', pageSize: '50' });
      if (row.offerId) params.set('focusOfferId', row.offerId);
      const [accountPayload, offerPayload] = await Promise.all([
        getPayload<AccountDetail>(`/api/bi/commercial/accounts/${encodeURIComponent(row.companyId)}/activities?${params}`),
        row.offerId ? getPayload<OfferDetail>(`/api/bi/commercial/offers/${encodeURIComponent(row.offerId)}/detail`) : Promise.resolve(undefined),
      ]);
      setAccountDetail({ ...accountPayload.data, pagination: accountPayload.pagination });
      if (offerPayload) setOfferDetail(offerPayload.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error desconocido.');
    } finally {
      setActivitiesLoading(false);
      setOfferLoading(false);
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
      {initialCompanyId && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"><span>Filtrando oportunidades de <b>{initialCompanyId}</b>.</span><button type="button" onClick={onBackToAccounts} className="rounded-lg bg-white px-3 py-1.5 font-bold text-sky-800 shadow-sm">Volver a cuentas y actividades</button></div>}
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[calc(100vh-18rem)] overflow-auto">
          <table className="min-w-max text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-bold uppercase text-slate-500 shadow-sm"><tr><th className="px-4 py-3">Expediente</th>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr><tr><th />{columns.map((column) => <FilterCell key={column.key} label={column.label} value={filters[column.key] || ''} onChange={(value) => { setFilters((current) => ({ ...current, [column.key]: value })); setPage(0); }} />)}</tr></thead>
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
          <div className="order-first border-b border-slate-200 bg-slate-50 p-4">
            <button type="button" onClick={() => { setSelected(undefined); setAccountDetail(undefined); setOfferDetail(undefined); }} className="mb-3 rounded-lg border bg-white px-3 py-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50">Volver a la tabla</button>
            <div className="grid gap-4 xl:grid-cols-2">
              <article className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Oportunidad {selected.opportunityId}</p>
                <h3 className="mt-2 text-lg font-bold">{selected.businessName || selected.companyId}</h3>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Alta</dt><dd className="font-semibold">{shortDate(selected.createdAt)}</dd></div><div><dt className="text-slate-500">Estado</dt><dd className="font-semibold">{selected.opportunityStatus || 'Sin dato'}</dd></div><div><dt className="text-slate-500">Importe</dt><dd className="font-semibold">{money(selected.amount)}</dd></div><div><dt className="text-slate-500">Actividades cuenta</dt><dd className="font-semibold">{selected.accountActivities}</dd></div></dl>
                <div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Texto de oportunidad</p><TextValue value={selected.opportunityText || selected.reason} /></div>
              </article>
              <article className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Oferta comercial</p>
                {selected.offerNumber ? <><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold text-sky-800">{selected.offerNumber}</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Estado {selected.offerStatus || 'sin dato'}</span></div><p className="mt-1 text-sm font-semibold">{selected.offerDescription || 'Sin descripción'}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Fecha oferta</dt><dd>{shortDate(selected.offerDate)}</dd></div><div><dt className="text-slate-500">Validez</dt><dd>{shortDate(selected.validUntil)}</dd></div><div><dt className="text-slate-500">Cliente</dt><dd>{selected.customerCode || 'Sin código'}</dd></div><div><dt className="text-slate-500">Revisión</dt><dd>{selected.offerRevision ?? 0}</dd></div><div><dt className="text-slate-500">Base oferta</dt><dd className="font-semibold">{money(offerDetail?.summary.amount ?? selected.amount)}</dd></div><div><dt className="text-slate-500">IVA</dt><dd className="font-semibold">{money(offerDetail?.summary.vatAmount)}</dd></div></dl><div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Observaciones</p><TextValue value={selected.offerObservations} /></div><div className="mt-4"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Observaciones internas</p><TextValue value={selected.internalObservations} /></div></> : <p className="mt-3 text-sm text-slate-500">Esta oportunidad todavía no tiene oferta comercial.</p>}
              </article>
            </div>
            {selected.offerNumber && <article className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3"><div><p className="font-bold">Detalle de la oferta</p><p className="text-xs text-slate-500">{offerLoading ? 'Consultando líneas de Expertis…' : `${offerDetail?.lines.length || 0} líneas vinculadas a ${selected.offerNumber}`}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">Total con IVA {money(offerDetail?.summary.totalWithVat)}</span></div>
              <div className="max-h-80 overflow-auto">
                <table className="min-w-max text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-bold uppercase text-slate-500 shadow-sm"><tr>{['Artículo', 'Descripción', 'Cantidad', 'Precio', 'Dto.', 'Base', 'IVA', 'Total'].map((label) => <th key={label} className="px-3 py-2">{label}</th>)}</tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {!offerLoading && !offerDetail?.lines.length && <tr><td colSpan={8} className="px-4 py-5 text-slate-500">No hay líneas de detalle para esta oferta.</td></tr>}
                    {offerDetail?.lines.map((line) => <tr key={line.lineId} className="align-top hover:bg-slate-50"><td className="px-3 py-2 font-semibold">{line.articleId || 'Sin artículo'}</td><td className="w-[32rem] max-w-xl px-3 py-2"><TableTextPreview value={line.description || line.observations} /></td><td className="px-3 py-2">{Number(line.quantity || 0).toLocaleString('es-ES')} {line.unit || ''}</td><td className="px-3 py-2">{money(line.salePrice ?? line.price)}</td><td className="px-3 py-2">{[line.discount1, line.discount2, line.discount3].filter(Boolean).map((value) => `${Number(value).toLocaleString('es-ES')}%`).join(' + ') || 'Sin dto.'}</td><td className="px-3 py-2 font-semibold">{money(line.amount)}</td><td className="px-3 py-2">{money(line.vatAmount)}</td><td className="px-3 py-2 font-semibold">{money(line.totalWithVat)}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </article>}
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white"><div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3"><FolderOpen size={18} className="text-sky-700" /><div><p className="font-bold">Cuenta CRM y actividades</p><p className="text-xs text-slate-500">Relación por empresa {selected.companyId}{selected.offerNumber ? ` · oferta ${selected.offerNumber}` : ''}</p></div></div><ActivityList detail={accountDetail} loading={activitiesLoading} focusOfferId={selected.offerId} /></div>
          </div>
        )}
        <PaginationControls pagination={pagination} loading={loading} onPage={(next) => { setSelected(undefined); setAccountDetail(undefined); setOfferDetail(undefined); setPage(next); }} />
      </div>
    </section>
  );
}
