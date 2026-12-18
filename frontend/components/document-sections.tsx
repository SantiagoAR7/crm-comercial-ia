'use client';

import { useState } from 'react';
import { Calculator, ChevronDown, FileCheck2, Files, Receipt, UploadCloud, UserRound, Users } from 'lucide-react';

export const purchaseViews = [
  ['all', 'Todos los documentos'],
  ['waiting', 'Pendientes de casar'],
  ['matched', 'Casados'],
  ['approved', 'Aprobados'],
  ['issues', 'Con diferencias'],
  ['reading', 'Incidencias de lectura'],
] as const;
export type PurchaseView = typeof purchaseViews[number][0];
type Props = {
  section: 'tickets' | 'purchases' | 'accounting';
  technician: string;
  purchaseView: PurchaseView;
  onTechnician: (value: string) => void;
  onUploadTicket?: (technician: string) => void;
  onPurchaseView: (value: PurchaseView) => void;
  onAccounting: () => void;
};
const technicians = Array.from({ length: 17 }, (_, i) => `TECNICO ${String(i + 1).padStart(2, '0')}`);
const itemClass = (active: boolean) => `flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold transition ${active ? 'bg-white text-[#0b2d5d] shadow-sm' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`;

export default function DocumentSections({ section, technician, purchaseView, onTechnician, onUploadTicket, onPurchaseView, onAccounting }: Props) {
  const [expanded, setExpanded] = useState<'tickets' | 'purchases' | null>('tickets');
  return <nav aria-label="Áreas de gestión documental" className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-2 pt-4">
    <section>
      <button type="button" aria-expanded={expanded === 'tickets'} aria-controls="document-menu-tickets" onClick={() => setExpanded(expanded === 'tickets' ? null : 'tickets')} className="flex w-full items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-left text-xs font-extrabold uppercase tracking-wide hover:bg-white/10">
        <Receipt size={17} className="shrink-0" /><span className="flex-1">Tickets técnicos</span><ChevronDown size={17} className={`transition-transform ${expanded === 'tickets' ? 'rotate-180' : ''}`} />
      </button>
      {expanded === 'tickets' && <div id="document-menu-tickets" className="mt-2 max-h-[48vh] space-y-0.5 overflow-y-auto pr-1">
        {['', ...technicians].map(value => {
          const Icon = value ? UserRound : Users;
          const active = section === 'tickets' && technician === value;
          if (!value) return <button type="button" key="all" aria-current={active ? 'page' : undefined} onClick={() => onTechnician(value)} className={itemClass(active)}><Icon size={16} className="shrink-0" />Todos los tickets</button>;
          return <div key={value} className={`flex items-center gap-1 rounded-xl pr-1 transition ${active ? 'bg-white text-[#0b2d5d] shadow-sm' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`}>
            <button type="button" aria-current={active ? 'page' : undefined} onClick={() => onTechnician(value)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold">
              <Icon size={16} className="shrink-0" />{value}
            </button>
            {onUploadTicket && <button type="button" aria-label={`Subir ticket para ${value}`} title={`Subir ticket para ${value}`} onClick={(event) => { event.stopPropagation(); onUploadTicket(value); }} className={`shrink-0 rounded-lg p-1.5 ${active ? 'text-[#0b2d5d] hover:bg-blue-50' : 'text-blue-100 hover:bg-white/10 hover:text-white'}`}>
              <UploadCloud size={16} />
            </button>}
          </div>;
        })}
      </div>}
    </section>
    <section>
      <button type="button" aria-expanded={expanded === 'purchases'} aria-controls="document-menu-purchases" onClick={() => setExpanded(expanded === 'purchases' ? null : 'purchases')} className="flex w-full items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-left text-xs font-extrabold uppercase tracking-wide hover:bg-white/10">
        <Files size={17} className="shrink-0" /><span className="flex-1">Facturas y albaranes</span><ChevronDown size={17} className={`transition-transform ${expanded === 'purchases' ? 'rotate-180' : ''}`} />
      </button>
      {expanded === 'purchases' && <div id="document-menu-purchases" className="mt-2 space-y-0.5">
        {purchaseViews.map(([value, label]) => <button type="button" key={value} aria-current={section === 'purchases' && purchaseView === value ? 'page' : undefined} onClick={() => onPurchaseView(value)} className={itemClass(section === 'purchases' && purchaseView === value)}><FileCheck2 size={16} className="shrink-0" />{label}</button>)}
      </div>}
    </section>
    <section>
      <button type="button" aria-current={section === 'accounting' ? 'page' : undefined} onClick={onAccounting} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-left text-xs font-extrabold uppercase tracking-wide transition ${section === 'accounting' ? 'border-white bg-white text-[#0b2d5d] shadow-sm' : 'border-white/15 bg-white/5 text-white hover:bg-white/10'}`}>
        <Calculator size={17} className="shrink-0" /><span className="flex-1">Cuentas contables 600</span>
      </button>
    </section>
  </nav>;
}
