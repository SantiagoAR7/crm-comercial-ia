'use client';
import Image from 'next/image';
import Link from 'next/link';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {House,LogOut,Menu,X} from 'lucide-react';
import {logoutPortal} from '@/app/portal/actions';

const SwitchContext=createContext(false);
export function ModuleAccess({canSwitch,children}:{canSwitch:boolean;children:ReactNode}){
 return <SwitchContext.Provider value={canSwitch}>{children}</SwitchContext.Provider>;
}
export const itemStyle=(active:boolean)=>'flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-sm font-semibold transition '+(active?'border-white bg-white text-[#082b5b] shadow-sm':'border-white/15 bg-white/5 text-blue-100 hover:bg-white/10 hover:text-white');
export function MenuFooter({user}:{user?:string}){
 const canSwitch=useContext(SwitchContext);
 const action='flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-white hover:bg-white/10';
 return <div className="mt-auto shrink-0 rounded-2xl border border-white/10 bg-white/5 p-3">
 {user&&<p className="mb-2 truncate text-xs font-medium text-blue-200">{user}</p>}
 {canSwitch&&<Link className={action} href="/"><House size={17}/>Cambiar de módulo</Link>}
 <form action={logoutPortal}><button className={action}><LogOut size={17}/>Cerrar sesión</button></form>
 </div>
}
export function ModuleMenu({title,user,children}:{title:string;user?:string;children:ReactNode}){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!open)return;const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[open]);
 return <>
 <button onClick={()=>setOpen(true)} aria-expanded={open} aria-label="Abrir menú" className="flex w-full items-center gap-3 bg-[#082b5b] px-5 py-4 font-bold text-white lg:hidden"><Menu size={20}/>{title}</button>
 {open&&<button aria-label="Cerrar menú" onClick={()=>setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"/>}
 <aside className={(open?'flex':'hidden')+' fixed inset-y-0 left-0 z-50 w-72 max-w-[92vw] flex-col overflow-y-auto border-r border-blue-900/20 bg-[#082b5b] px-4 py-5 text-white shadow-xl lg:flex'}>
 <div className="flex items-center gap-3 px-2"><Link href="/" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm"><Image src="/icon.png" alt="Davofrío" width={42} height={42} priority/></Link>
 <div><p className="text-lg font-extrabold tracking-wide">DAVOFRÍO</p><p className="text-xs font-medium text-blue-200">{title}</p></div>
 <button className="ml-auto p-2 lg:hidden" aria-label="Cerrar menú lateral" onClick={()=>setOpen(false)}><X size={20}/></button></div>
 <div className="my-6 h-px shrink-0 bg-white/10"/>
 <div className="mb-5 min-h-0 flex-1 overflow-y-auto" onClick={e=>{if((e.target as Element).closest('a,button'))setOpen(false)}}>{children}</div>
 <MenuFooter user={user}/>
 </aside></>
}
