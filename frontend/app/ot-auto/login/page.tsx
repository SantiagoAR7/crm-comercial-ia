'use client';
import RecoveryLinks from '../../../components/recovery-links';

import { FormEvent, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ClipboardCheck, LockKeyhole, ShieldCheck } from 'lucide-react';

export default function AutoOtLoginPage() {
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/auto-ot/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ username, password }) });
      const body = await response.json();
      if (!response.ok) throw Error(body.error || 'No se pudo iniciar sesión.');
      window.location.replace('/ot-auto');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión.'); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
    <section className="flex flex-col justify-between bg-[radial-gradient(circle_at_18%_20%,rgba(34,211,238,0.16),transparent_45%),linear-gradient(145deg,#061a35,#0b3b70)] p-7 text-white sm:p-12 lg:p-16">
      <Link href="/" className="flex w-fit items-center gap-3"><span className="rounded-xl bg-white p-1.5"><Image src="/icon.png" alt="Davofrío" width={44} height={44} priority /></span><span><span className="block text-xl font-extrabold tracking-wide">DAVOFRÍO</span><span className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-200">Portal corporativo</span></span></Link>
      <div className="max-w-lg py-12 lg:py-24"><span className="inline-flex rounded-2xl border border-white/15 bg-white/10 p-4 text-cyan-100"><ClipboardCheck size={30} /></span><p className="mt-7 text-xs font-bold uppercase tracking-[0.22em] text-cyan-200">Postventa · Automatización</p><h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Cada OT,<br />con su seguimiento.</h1><p className="mt-6 max-w-md text-base leading-7 text-blue-100">Consulta las órdenes creadas automáticamente, los datos de cada persona y sus correos de confirmación.</p><div className="mt-8 flex items-center gap-2 text-xs font-semibold text-blue-200"><ShieldCheck size={17} />Acceso individual al módulo de OT</div></div>
      <Link href="/" className="flex w-fit items-center gap-2 text-xs font-semibold text-blue-200 hover:text-white"><ArrowLeft size={15} />Volver al portal corporativo</Link>
    </section>
    <section className="flex items-center justify-center px-5 py-12 sm:p-12">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.13em] text-blue-800"><LockKeyhole size={12} />Acceso protegido</div>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#082b5b]">OT creadas automáticamente</h2><p className="mt-3 text-sm leading-6 text-slate-500">Inicia sesión para consultar el historial y sus detalles.</p>
        <label className="mt-8 block text-sm font-semibold text-slate-700">Usuario<input autoComplete="username" required value={username} onChange={event => setUsername(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal outline-none focus:border-blue-700 focus:ring-4 focus:ring-blue-100" placeholder="Tu usuario de acceso" /></label>
        <label className="mt-5 block text-sm font-semibold text-slate-700">Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal outline-none focus:border-blue-700 focus:ring-4 focus:ring-blue-100" /></label>
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <RecoveryLinks profile="auto-ot"/>
        <button disabled={busy} className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b3769] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/15 hover:bg-[#082b5b] disabled:opacity-50">{busy ? 'Comprobando…' : 'Entrar al módulo'}{!busy && <ArrowRight size={16} />}</button>
        <p className="mt-5 text-center text-xs leading-5 text-slate-400">La sesión de este módulo es independiente de las demás áreas del portal.</p>
      </form>
    </section>
  </main>;
}
