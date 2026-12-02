'use client';
import {useEffect,useRef,useState} from 'react';

export default function TicketImageViewer({src,onClose}:{src:string;onClose:()=>void}) {
  const [zoom,setZoom]=useState(100),[failed,setFailed]=useState(false);
  const pane=useRef<HTMLDivElement>(null);
  const drag=useRef<{x:number;y:number;left:number;top:number}|null>(null);
  const close=useRef<HTMLButtonElement>(null);
  useEffect(()=>{const previous=document.activeElement as HTMLElement|null;close.current?.focus();const listener=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose();}};window.addEventListener('keydown',listener);return()=>{window.removeEventListener('keydown',listener);previous?.focus();};},[onClose]);
  return <div role="dialog" aria-modal="true" aria-label="Ampliar foto del ticket" className="fixed inset-0 z-[80] flex flex-col bg-slate-950 text-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 p-3"><p className="font-bold">Foto original · Arrastra para desplazarte</p><div className="flex items-center gap-2"><button aria-label="Reducir imagen" onClick={()=>setZoom(z=>Math.max(25,z-25))} className="rounded-lg border px-4 py-2">−</button><output aria-live="polite" className="w-16 text-center">{zoom}%</output><button aria-label="Aumentar imagen" onClick={()=>setZoom(z=>Math.min(500,z+25))} className="rounded-lg border px-4 py-2">+</button><button onClick={()=>setZoom(100)} className="rounded-lg border px-3 py-2">Restablecer</button><button ref={close} onClick={onClose} aria-label="Cerrar imagen ampliada" className="rounded-lg bg-white px-3 py-2 font-bold text-slate-900">Cerrar</button></div></div>
    {failed&&<p role="alert" className="p-3 text-amber-200">La imagen no está disponible. Cierra la revisión y vuelve a abrir el ticket para renovar el acceso.</p>}
    <div ref={pane} className="min-h-0 flex-1 cursor-grab overflow-auto" style={{touchAction:'none'}} onPointerDown={e=>{if(e.button!==0||!pane.current)return;drag.current={x:e.clientX,y:e.clientY,left:pane.current.scrollLeft,top:pane.current.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!drag.current||!pane.current)return;pane.current.scrollLeft=drag.current.left-(e.clientX-drag.current.x);pane.current.scrollTop=drag.current.top-(e.clientY-drag.current.y);}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
      <img src={src} alt="Detalle ampliado del ticket original" draggable={false} onError={()=>setFailed(true)} style={{width:`${zoom}%`,maxWidth:'none'}} className="block h-auto select-none bg-white"/>
    </div>
  </div>;
}
