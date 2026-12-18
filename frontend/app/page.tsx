import { redirect } from 'next/navigation';
import { loginPortal } from './portal/actions';
import { destinations, portalIdentity } from './portal/session';
import Image from 'next/image';
import Link from 'next/link';
import { BarChart3, BriefcaseBusiness, CalendarDays, ClipboardCheck, FileCheck2, Network, Search, Workflow, Wrench } from 'lucide-react';

const modules = [
  {href:'/heiwa',title:'HEIWA',description:'Asistencias, puestas en marcha, activos y documentación.',icon:ClipboardCheck,accent:'from-teal-600 to-blue-950',badge:'Posventa'},
  {
    href: '/crm',
    title: 'Campañas de mantenimiento',
    description: 'Contactos, instalaciones, campañas, oportunidades y seguimiento comercial.',
    icon: BriefcaseBusiness,
    accent: 'from-blue-700 to-blue-950',
    badge: 'Gestión comercial',
  },
  {
    href: '/redes',
    title: 'Redes sociales',
    description: 'Control de automatizaciones, contenidos, publicaciones y errores de las cuentas.',
    icon: Network,
    accent: 'from-sky-500 to-blue-700',
    badge: 'Automatización',
  },
  {
    href: '/prospeccion',
    title: 'Prospección',
    description: 'Búsqueda, enriquecimiento y seguimiento de nuevos contactos y empresas.',
    icon: Search,
    accent: 'from-cyan-500 to-teal-700',
    badge: 'Desarrollo comercial',
  },
  {
    href: '/bi',
    title: 'Business Intelligence',
    description: 'Indicadores, análisis y visión ejecutiva de la actividad de Davofrío.',
    icon: BarChart3,
    accent: 'from-indigo-500 to-violet-800',
    badge: 'Analítica',
  },
  {
    href: '/planificacion',
    title: 'Planificación',
    description: 'Planner, avisos técnicos e instalaciones en tableros operativos.',
    icon: CalendarDays,
    accent: 'from-blue-600 to-cyan-800',
    badge: 'Operaciones',
  },
  {
    href: '/facturas',
    title: 'Gestión documental',
    description: 'Tickets de técnicos, facturas y albaranes de compra en un mismo módulo.',
    icon: FileCheck2,
    accent: 'from-emerald-500 to-emerald-800',
    badge: 'Administración',
  },
  {
    href: '/ot-auto',
    title: 'OT creadas automáticamente',
    description: 'Historial de órdenes de trabajo, datos de cada persona y correos de confirmación.',
    icon: ClipboardCheck,
    accent: 'from-cyan-500 to-blue-900',
    badge: 'Postventa',
  },

  {
    href: '/servicio-tecnico',
    title: 'Servicio técnico',
    description: 'Avisos, agenda de técnicos, partes de trabajo, contratos y revisiones preventivas.',
    icon: Wrench,
    accent: 'from-sky-600 to-blue-950',
    badge: 'Postventa',
  },
  {
    href: '/gestion-estados',
    title: 'Gestión de estados y automatizaciones',
    description: 'Tableros por departamento, reglas por estado y seguimiento de correos.',
    icon: Workflow,
    accent: 'from-blue-600 to-indigo-900',
    badge: 'Automatización',
  },
];

function PortalHeader({ authenticated = false }: { authenticated?: boolean }) {
  return (
        <header className="overflow-hidden rounded-[2rem] bg-[linear-gradient(125deg,#061a35_0%,#082b5b_52%,#0b4481_100%)] px-6 py-8 text-white shadow-2xl shadow-blue-950/20 sm:px-10 sm:py-10">
          <div className={authenticated ? "flex flex-col gap-8 md:flex-row md:items-center" : "flex justify-center"}>
            <div className={authenticated ? "flex items-center gap-4" : "flex flex-wrap items-center justify-center gap-4 text-center"}>
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-xl shadow-slate-950/20">
                <Image src="/icon.png" alt="Davofrío" width={68} height={68} priority />
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.22em] text-blue-200">Portal corporativo</p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">DAVOFRÍO</h1>
                {authenticated && <p className="mt-1 text-sm text-blue-100 sm:text-base">Elige uno de tus módulos</p>}
              </div>
            </div>
          </div>
        </header>
  );
}

export default async function ModulesPage({ searchParams }: { searchParams: Promise<{ error?: string; ayuda?: string }> }) {
  const identity = await portalIdentity();
  const { error, ayuda } = await searchParams;
  if (!identity) return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#eef3f9] px-5 py-8 sm:px-8">
    <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-200/60 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-red-100/80 blur-3xl" />
    <div className="relative w-full max-w-lg">
      <PortalHeader />
      <section aria-labelledby="login-heading" className="relative mt-5 w-full space-y-5 overflow-hidden rounded-3xl border border-white bg-white p-6 shadow-xl shadow-slate-300/50 sm:p-8">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 via-blue-700 to-blue-950" />
      <h2 id="login-heading" className="text-center text-2xl font-extrabold tracking-tight text-[#082b5b]">Acceso al portal</h2>
      <form action={loginPortal} className="space-y-4">
        <label className="block font-semibold">Usuario<input name="username" required maxLength={80} autoComplete="username" className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-normal focus-visible:outline-2 focus-visible:outline-blue-600" /></label>
        <label className="block font-semibold">Contraseña<input name="password" required type="password" maxLength={256} autoComplete="current-password" className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-normal focus-visible:outline-2 focus-visible:outline-blue-600" /></label>
        {error && <p role="alert" className="text-sm text-red-800">{error === 'config' ? 'El acceso no está disponible ahora. Inténtalo nuevamente.' : 'Usuario o contraseña incorrectos, o demasiados intentos.'}</p>}
        <button className="w-full rounded-xl bg-gradient-to-r from-[#082b5b] to-[#0b4481] p-3 font-bold text-white shadow-md shadow-blue-950/20 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Iniciar sesión</button>
      </form>
      <nav className="flex flex-wrap justify-center gap-x-4 gap-y-3 border-t border-slate-200 pt-4 text-sm font-medium text-blue-900" aria-label="Ayuda de acceso">
        <Link className="underline" href="/?ayuda=usuario">Olvidé mi usuario</Link>
        <Link className="underline" href="/?ayuda=clave">Olvidé mi contraseña</Link>
        <a className="underline" href="mailto:transformaciondigital@davofrio.com">Contactar con administración</a>
      </nav>
      {(ayuda === 'usuario' || ayuda === 'clave') && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm">
        <a className="font-semibold underline" href={'mailto:transformaciondigital@davofrio.com?subject=' + encodeURIComponent(ayuda === 'usuario' ? 'Recuperar usuario del portal' : 'Restablecer contraseña del portal')}>
          {ayuda === 'usuario' ? 'Solicitar recuperación de usuario' : 'Solicitar restablecimiento de contraseña'}
        </a>
      </p>}
      </section>
    </div>
  </main>;
  const effectiveModules = identity.username.toLowerCase() === 'adrian' && identity.modules.includes('prospecting') && !identity.modules.includes('planning')
    ? [...identity.modules, 'planning' as const]
    : identity.modules;
  if (effectiveModules.length === 1) redirect(destinations[effectiveModules[0]] + (effectiveModules[0] === 'service' ? '?vista=' + (identity.technician ? 'ordenes' : 'panel') : ''));
  const allowed = new Set<string>(effectiveModules.map(module => destinations[module]));
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#eef3f9] px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-200/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-red-100/80 blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <PortalHeader authenticated />

        <section className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Módulos disponibles">
          {modules.filter(module => allowed.has(module.href)).map(({ href, title, description, icon: Icon, accent, badge }) => (
            <Link
              key={href}
              href={href}
              className="group relative overflow-hidden rounded-3xl border border-white bg-white p-6 shadow-lg shadow-slate-300/45 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-950/10 focus:outline-none focus:ring-4 focus:ring-blue-200"
            >
              <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${accent}`} />
              <div className="flex items-start justify-between gap-4">
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-lg`}>
                  <Icon size={27} />
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600">{badge}</span>
              </div>
              <h2 className="mt-6 text-xl font-extrabold text-slate-950">{title}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{description}</p>
              <div className="mt-6 flex items-center gap-2 text-sm font-bold text-[#082b5b]">
                Entrar al módulo
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
              </div>
            </Link>
          ))}
        </section>

        <footer className="mt-8 text-center text-xs text-slate-500">
          Portal interno de Davofrío · Los datos de cada módulo están protegidos por su propia sesión.
        </footer>
      </div>
    </main>
  );
}
