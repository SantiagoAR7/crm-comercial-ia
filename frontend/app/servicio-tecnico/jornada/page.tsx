import {ModuleMenu} from '@/components/module-menu';
import { redirect } from 'next/navigation';
import { logoutService } from '../../gestion-estados/actions';
import { getServiceAccess } from '../service-access';
import { madridDate } from '../service-refrigerant';
import { currentDriver } from '../driver-session';
import { registerToday } from './actions';

export default async function TechnicianDayPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const access = await getServiceAccess();
  if (!access) redirect('/servicio-tecnico/login');
  if (access.role !== 'technician') redirect('/servicio-tecnico?vista=tecnicos');
  const position = access.account.technicianId;
  if (await currentDriver()) redirect('/servicio-tecnico?vista=ordenes');
  const { error } = await searchParams;

  return <div className="lg:pl-72"><ModuleMenu title="Servicio técnico" user={position}><a className="block rounded-xl bg-white px-3 py-3 text-sm font-semibold text-blue-950" href="/servicio-tecnico?vista=rrhh">Mi espacio de RR. HH.</a></ModuleMenu><main className="grid min-h-screen place-items-center bg-slate-100 p-4 text-slate-950">
    <section className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      <p className="font-bold text-blue-900">{position}</p>
      <h1 className="text-2xl font-bold">Hola, por favor ingresa tu nombre</h1>
      <p className="text-sm text-slate-600">Administración verá quién está usando este puesto hoy. Solo te lo pediremos al iniciar sesión y al cambiar de día.</p>
      <form action={registerToday} className="space-y-4">
        <label className="block font-semibold">Nombre del técnico
          <input name="displayName" autoComplete="name" required minLength={2} maxLength={120}
            className="mt-1 block w-full rounded-lg border p-3 font-normal" />
        <small className="block mt-2">PON PRIMER NOMBRE Y PRIMER APELLIDO</small></label>
        {error && <p role="alert">{error === 'nombre' ? 'Escribe solo tu primer nombre y primer apellido. Ejemplo: Juan Pérez.' : 'No se pudo guardar el nombre. Vuelve a intentarlo.'}</p>}
        <button className="w-full rounded-lg bg-blue-950 px-4 py-3 font-semibold text-white">Continuar a mis órdenes</button>
      </form>

    <a className="block text-center font-semibold text-blue-900" href="/servicio-tecnico?vista=rrhh">Mi espacio de RR. HH.</a></section>
  </main></div>;
}
