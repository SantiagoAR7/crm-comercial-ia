import "./office.css";
import {ModuleMenu} from '@/components/module-menu';
import {UsersRound, ClipboardList, CarFront, CalendarDays, LayoutDashboard, ChevronRight} from 'lucide-react';
import TodayAssignments from './today-assignments';
import HR from './rrhh/panel';
import ServiceExpertis from './service-expertis';
import ServiceVehicles, { VehicleReadingReminder } from './service-vehicles';
import { DispatchBoard } from './service-operations';
import Daily from './daily-reader';
import Maintenance from './maintenance-reader';
import QuotesReader from './quotes-reader';
import { madridDate } from './service-refrigerant';
import { currentDriver } from './driver-session';
import BillingReader from './billing-reader';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logoutService } from '../gestion-estados/actions';
import { getServiceAccess } from './service-access';
import ServiceNotices from './service-notices';
import ServiceEquipmentView from './service-equipment-view';
import ServiceReport from './service-report';
import PendingServiceDeliveries from './service-delivery-pending';
import ServiceDelivery from './service-delivery';
import ServiceRefrigerantRegister from './service-refrigerant-register';
import ServiceSchedule from './service-schedule';
import ServiceContracts from './service-contracts';
import ServiceTechnicians from './service-technicians';
import ServicePreventiveView from './service-preventive-view';

const navigation = [
  { view: 'expertis', label: 'Partes de Expertis', href: '/servicio-tecnico?vista=expertis' },
  { view: 'vehiculos', label: 'Vehículos', href: '/servicio-tecnico?vista=vehiculos' },
  { view: 'despacho', label: 'Agenda por técnico', href: '/servicio-tecnico?vista=despacho' },
  { view: 'presupuestos', label: 'Presupuestos', href: '/servicio-tecnico?vista=presupuestos' },
  { view: 'panel', label: 'Panel', href: '/servicio-tecnico?vista=panel' },
  { view: 'avisos', label: 'Avisos', href: '/servicio-tecnico' },
  { view: 'rrhh', label: 'RRHH', href: '/servicio-tecnico?vista=rrhh' },
  { view: 'facturacion', label: 'Facturación', href: '/servicio-tecnico?vista=facturacion' },
  { view: 'partes-pendientes', label: 'Partes pendientes', href: '/servicio-tecnico?vista=partes-pendientes' },
  { view: 'equipos', label: 'Equipos', href: '/servicio-tecnico?vista=equipos' },
  { view: 'agenda', label: 'Agenda', href: '/servicio-tecnico?vista=agenda' },
  { view: 'ordenes', label: 'Órdenes de hoy', href: '/servicio-tecnico?vista=ordenes' },
  { view: 'tecnicos', label: 'Técnicos', href: '/servicio-tecnico?vista=tecnicos' },
  { view: 'preventivos', label: 'Preventivos', href: '/servicio-tecnico?vista=preventivos' },
  { view: 'refrigerantes', label: 'Refrigerantes', href: '/servicio-tecnico?vista=refrigerantes' },
  { view: 'contratos', label: 'Contratos de mantenimiento', href: '/servicio-tecnico?vista=contratos' },
] as const;

const officeGroups = [
  { title: 'Operación diaria', views: ['panel', 'despacho', 'tecnicos', 'expertis'] },
  { title: 'Equipos y mantenimiento', views: ['equipos', 'contratos', 'preventivos', 'refrigerantes'] },
  { title: 'Administración', views: ['presupuestos', 'facturacion', 'vehiculos', 'rrhh' ] },
] as const;

type Params = Record<string, string | undefined>;

export default async function TechnicalServicePage({ searchParams }: { searchParams: Promise<Params> }) {
  const access = await getServiceAccess();
  if (!access) redirect('/servicio-tecnico/login');
  const technician = access.role === 'technician' ? access.account.technicianId : undefined;
  const dayName = technician ? (await currentDriver())?.name : undefined;
  const params = await searchParams;
  if (technician && !dayName && (params.vista!=='rrhh'||!!params.aviso)) redirect('/servicio-tecnico/jornada');
  if (params.vista === 'parte' || params.vista === 'certificado') {
    return <ServiceReport id={params.aviso} technician={technician} certificate={params.vista === 'certificado'} />;
  }
  const active = technician ? (params.vista==='rrhh'?'rrhh':params.vista === 'vehiculos' ? 'vehiculos' : 'ordenes') : navigation.find(item => item.view === params.vista)?.view || (params.aviso || params.nuevo || params.error ? 'avisos' : 'panel');
  const nested = ['avisos', 'agenda', 'ordenes', 'partes-pendientes'];
  const groups = technician
    ? [{ title: '', views: ['ordenes', 'vehiculos','rrhh'] as const }]
    : officeGroups;
  const highlighted = !technician && nested.includes(active)
    ? active === 'partes-pendientes' ? 'expertis' : 'despacho'
    : active;
  return <div className={(technician?"":"sat-office ")+"min-h-screen bg-slate-100 text-slate-950 lg:pl-72"}>
    <ModuleMenu title="Servicio técnico" user={technician ? [technician,dayName].filter(Boolean).join(" · ") : "Administración"}>
      <nav aria-label="Servicio técnico" className="space-y-5">
        {groups.map(group => <section className="space-y-2" key={group.title || 'Técnico'}>
          {group.title && <h2 className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-300">{group.title}</h2>}
          {group.views.map(view => {
            const item = navigation.find(entry => entry.view === view)!;
            const MenuIcon = ({rrhh:UsersRound,ordenes:ClipboardList,vehiculos:CarFront,agenda:CalendarDays,panel:LayoutDashboard} as Record<string,typeof CarFront>)[view] || ChevronRight;
            return <Link key={view} href={item.href} aria-current={view === highlighted ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold transition ${view === highlighted ? 'border-white bg-white text-[#082b5b] shadow-sm' : 'border-white/15 bg-white/5 text-blue-100 hover:bg-white/10'}`}>
              <MenuIcon size={18} className="shrink-0"/>{item.label}
            </Link>;
          })}
        </section>)}
      </nav>
    </ModuleMenu>
    <main className="min-w-0 p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">

        {access.role === 'admin' && (active === 'rrhh' || active === 'vehiculos') && <TodayAssignments />}
        {technician && active === 'ordenes' && !params.aviso && <><Link className="mb-4 block rounded-xl bg-blue-950 p-4 font-semibold text-white" href="/servicio-tecnico?vista=vehiculos">Registrar vehículo de hoy · Matrícula y fotos →</Link><VehicleReadingReminder technician={technician} /></>}
        {access.role === 'admin' && params.vista === 'entrega' ? <ServiceDelivery id={params.aviso} kind={params.tipo} result={params.resultado} />
          : technician && params.aviso ? <ServiceNotices noticeId={params.aviso} create={false} error={params.error} extraResult={params.extra} technician={technician} />
          : active === 'expertis' ? <Daily view="expertis" params={params}><ServiceExpertis ot={params.ot} /></Daily>
          : active === 'vehiculos' ? <ServiceVehicles params={params} technician={technician} result={params.resultado} />
          : active === 'despacho' ? <Daily view="despacho" params={params}><DispatchBoard date={params.fecha} selected={params.responsable} /></Daily>
          : active === 'presupuestos' ? <QuotesReader params={params} />
          : active === 'panel' ? <Daily view="panel" params={params} />
          : active === 'rrhh' ? <HR result={params.resultado} />
          : active === 'facturacion' ? <BillingReader params={params} />
          : active === 'partes-pendientes' ? <PendingServiceDeliveries page={params.paginaPartes} />
          : active === 'equipos' ? <Maintenance view="equipos" params={params}><ServiceEquipmentView params={params} /></Maintenance>
          : active === 'contratos' ? <Maintenance view="contratos" params={params}><ServiceContracts params={params} /></Maintenance>
          : active === 'tecnicos' ? <Daily view="tecnicos" params={params}><ServiceTechnicians selected={params.tecnico} page={params.paginaTecnico} filter={params.equipoEstado} /></Daily>
          : active === 'preventivos' ? <Maintenance view="preventivos" params={params}><ServicePreventiveView filter={params.filtro} page={params.paginaPreventivos} /></Maintenance>
          : active === 'refrigerantes' ? <Maintenance view="refrigerantes" params={params}><ServiceRefrigerantRegister year={params.anio} page={params.paginaRefrigerantes} /></Maintenance>
          : active === 'agenda' || active === 'ordenes' ? <ServiceSchedule orders={active === 'ordenes'} date={params.fecha} technician={params.tecnico} technicianId={technician} page={params.paginaAgenda} period={params.periodo} />
          : <ServiceNotices noticeId={params.aviso} create={params.nuevo === '1'} error={params.error} equipmentId={params.equipo}
              search={params.buscarEquipo} historyPage={params.paginaEquipo} rescheduled={params.reprogramada === '1'} conflictId={params.conflicto} deliveryResult={params.resultado} billingResult={params.facturacion} extraResult={params.extra} expertisResult={params.enlaceOT} />}
      </div>
    </main>
  </div>;
}
