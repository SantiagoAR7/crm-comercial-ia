'use client';

import { useState } from 'react';
import { ClipboardCopy } from 'lucide-react';

const accounts = [
  { code: '600.1', label: 'Correctivo Mango', use: 'Material y compras para trabajos correctivos de Mango.', example: '600.1 - [referencia correspondiente]' },
  { code: '600.2', label: 'Instalaciones Mango', use: 'Material destinado a instalaciones de Mango.', example: '600.2 - [referencia correspondiente]' },
  { code: '600.3', label: 'Preventivos Mango', use: 'Material y compras para mantenimientos preventivos de Mango.', example: '600.3 - [referencia correspondiente]' },
  { code: '600.4', label: 'Ingeniería (I+D, Techinit)', use: 'Compras y trabajos asociados a Ingeniería, I+D o Techinit.', example: '600.4 - [referencia correspondiente]' },
  { code: '600.5', label: 'Instalaciones', use: 'Material para instalaciones de clientes distintos de Mango.', example: '600.5 - INT26-XXXX' },
  { code: '600.6', label: 'Postventa', use: 'Repuestos o compras para una OT fuera de garantía.', example: '600.6 - OT26-XXXX' },
  { code: '600.7', label: 'Repuestos', use: 'Pedido general de repuestos a proveedor.', example: '600.7 - PC26-XXXX' },
];

export default function AccountingAccounts() {
  const [account, setAccount] = useState(accounts[0].code);
  const [reference, setReference] = useState('');
  const [copied, setCopied] = useState(false);
  const selected = accounts.find((item) => item.code === account) || accounts[0];
  const formatted = `${selected.code} - ${reference.trim() || '[referencia]'}`;

  async function copy() {
    if (!reference.trim()) return;
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return <div className="space-y-5">
    <header>
      <p className="text-sm font-semibold text-slate-500">Guía de compras</p>
      <h1 className="mt-1 text-3xl font-extrabold text-slate-950">Cuentas contables 600</h1>
      <p className="mt-2 text-sm text-slate-600">Consulta qué cuenta corresponde y prepara la referencia que debe figurar en el pedido, el albarán y la factura.</p>
    </header>
    <section className="rounded-xl border border-sky-200 bg-sky-50 p-5 text-sm leading-6 text-sky-950">
      <p className="font-bold">Regla para pedidos a proveedores</p>
      <p className="mt-1">Indica siempre el código contable y la referencia del pedido, instalación u OT. Solicita al proveedor que ambos datos aparezcan también en el albarán y en la factura.</p>
    </section>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
        <thead className="bg-[#0b2d5d] text-white"><tr><th className="px-4 py-3">Cuenta</th><th className="px-4 py-3">Clasificación</th><th className="px-4 py-3">Cuándo utilizarla</th><th className="px-4 py-3">Ejemplo</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{accounts.map((item) => <tr key={item.code} className="hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-3 font-extrabold text-[#0b2d5d]">{item.code}</td><td className="px-4 py-3 font-semibold">{item.label}</td><td className="px-4 py-3 text-slate-600">{item.use}</td><td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-700">{item.example}</td></tr>)}</tbody>
      </table></div>
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Preparar referencia para el proveedor</h2>
      <p className="mt-1 text-sm text-slate-500">Selecciona la cuenta e introduce el número real del pedido, instalación u OT.</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-[16rem_1fr_auto]">
        <select value={account} onChange={(event) => setAccount(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-sky-600">{accounts.map((item) => <option key={item.code} value={item.code}>{item.code} - {item.label}</option>)}</select>
        <input value={reference} onChange={(event) => setReference(event.target.value.toUpperCase())} placeholder="Ej.: PC26-1234, OT26-1234 o INT26-1234" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-sky-600" />
        <button type="button" onClick={copy} disabled={!reference.trim()} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0b2d5d] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#123d75] disabled:opacity-40"><ClipboardCopy size={17}/>{copied ? 'Copiado' : 'Copiar'}</button>
      </div>
      <div className="mt-4 rounded-lg bg-slate-950 px-4 py-3 font-mono text-sm font-bold text-white">{formatted}</div>
    </section>
    <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
      <p className="font-bold">Diferencia clave entre 600.6 y 600.7</p>
      <p className="mt-1"><b>Repuesto general:</b> 600.7 con referencia PC. <b>Repuesto para una OT fuera de garantía:</b> 600.6 con la OT correspondiente.</p>
    </section>
  </div>;
}
