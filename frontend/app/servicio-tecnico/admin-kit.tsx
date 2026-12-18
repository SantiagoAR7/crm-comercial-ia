import Link from 'next/link';
import {FileText,Receipt,CarFront,UsersRound,Search} from 'lucide-react';
import './admin-kit.css';
const modules={presupuestos:['Presupuestos',FileText],facturacion:['Facturación',Receipt],vehiculos:['Vehículos',CarFront],rrhh:['Recursos humanos',UsersRound]} as const;
export function Heading({view,note}:{view:keyof typeof modules,note:string}){
 const [title,Icon]=modules[view];
 return <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="rounded-2xl bg-blue-950 p-3 text-white"><Icon size={24} aria-hidden="true"/></span><div><p className="text-xs font-bold uppercase tracking-widest text-slate-500">Administración</p><h1 className="text-2xl font-bold tracking-tight text-blue-950">{title}</h1></div></div>
 <span className={'rounded-xl px-4 py-2 text-sm font-semibold '+(view==='rrhh'?'bg-amber-100 text-amber-950':'bg-blue-100 text-blue-950')}>{note}</span></header>
}
export function Metrics({items}:{items:[string,number][]}){
 return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{items.map(([title,n],i)=><div key={title} className={'rounded-2xl p-4 '+['bg-blue-950 text-white','bg-teal-100 text-teal-950','bg-amber-100 text-amber-950','bg-indigo-100 text-indigo-950'][i]}><p className="text-sm font-medium">{title}</p><strong className="mt-1 block text-2xl tabular-nums">{n}</strong></div>)}</div>
}
export function Controls({view,tabs,tab,y,m,q,reset}:{view:'presupuestos'|'facturacion',tabs:Record<string,string>,tab:string,y:number,m:string,q:string,reset:string}){
 const billing=view==='facturacion';
 const groups=billing?[['Ventas','resumen','facturas','pendiente','exentas'],['Cobros','cobros','vencidas','cobradas','revision'],['CRM','partes']]:[['Ofertas','resumen','todos','diseno','curso','aceptados','rechazados','caducados','ot'],['Órdenes de trabajo','pto','enviados','sin','seguimiento','programar'],['CRM','crm']];
 const current=Number(new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'}).slice(0,4));
 return <form key={[tab,y,m,q].join('|')} className="adm-filter" action="/servicio-tecnico">
 <input type="hidden" name="vista" value={view}/>
 <label>Vista<select name="lista" defaultValue={tab}>{groups.map(([label,...keys])=><optgroup label={label} key={label}>{keys.map(k=><option key={k} value={k}>{tabs[k]}</option>)}</optgroup>)}</select></label>
 <label>Año<select name="anio" defaultValue={y}>{Array.from({length:current-1999},(_,i)=><option key={i}>{current-i}</option>)}</select></label>
 <label>Mes<select name="mes" defaultValue={m}><option value="">Todo el año</option>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{new Date(2020,i,1).toLocaleString('es-ES',{month:'long'})}</option>)}</select></label>
 <label>Buscar<input name="buscar" defaultValue={q} placeholder={billing?'Cliente, factura u OT':'Cliente, oferta u OT'}/></label>
 <div><button type="submit"><Search size={16}/>Filtrar</button><Link prefetch={false} href={reset}>Limpiar</Link></div></form>
}
