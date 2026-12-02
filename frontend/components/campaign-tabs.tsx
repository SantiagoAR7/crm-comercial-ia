'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function CampaignTabs() {
  const pathname=usePathname();
  return <nav aria-label="Secciones de campañas" className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">{[
    ['/campanas','Campañas'],['/campanas/seguimiento','Seguimiento de emails y WhatsApp'],
  ].map(([href,label])=><Link key={href} href={href} aria-current={pathname===href?'page':undefined} className={`rounded-xl px-4 py-3 text-sm font-bold ${pathname===href?'bg-blue-900 text-white':'bg-white text-slate-600 hover:bg-blue-50'}`}>{label}</Link>)}</nav>;
}
