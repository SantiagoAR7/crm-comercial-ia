'use client';
import {useRouter} from 'next/navigation';
import {useEffect,useTransition} from 'react';
import {RefreshCw} from 'lucide-react';
export function Refresh(){
 const router=useRouter(),[pending,start]=useTransition();
 useEffect(()=>{
   const refresh=()=>{if(!document.hidden)router.refresh()};
   const timer=setInterval(refresh,60000);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[router]);
 return <button className="hwbtn" disabled={pending} onClick={()=>start(()=>router.refresh())}><RefreshCw size={16} className={pending?'animate-spin':''}/>{pending?'Consultando…':'Actualizar'}</button>
}
