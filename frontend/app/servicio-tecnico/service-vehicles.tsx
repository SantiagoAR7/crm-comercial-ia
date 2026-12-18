import VehicleDay from './vehicle-day';
import {Heading,Metrics} from './admin-kit';
import Link from 'next/link';
import { madridDate } from './service-refrigerant';
import { technicianOptions } from './technician-accounts';
import { formatWorkTime } from './service-work-time';
import { saveReading, saveVehicle } from './service-vehicle-actions';
import { vehicles, vehicleReadings, vehicleWeek, type Vehicle } from './service-vehicle-store';
import VehiclePhoto from './service-vehicle-photo';

const base = '/servicio-tecnico?vista=vehiculos';
const card = 'space-y-3 rounded-2xl border bg-white p-5';
const input = 'block w-full rounded-lg border p-2';

function VehicleFields({ vehicle }: { vehicle?: Vehicle }) {
  return <form action={saveVehicle} className="grid gap-3 sm:grid-cols-2">
    <input type="hidden" name="existing" value={vehicle?.plate || ''} />
    <label>Matrícula<input className={input} name="plate" required maxLength={15} defaultValue={vehicle?.plate} readOnly={!!vehicle} /></label>
    <label>Modelo<input className={input} name="model" required maxLength={120} defaultValue={vehicle?.model} /></label>
    <label>Puesto asignado<select className={input} name="technician" defaultValue={vehicle?.technician_id || ''}>
      <option value="">Sin asignar</option>
      {technicianOptions().map(option => <option key={option.technicianId}>{option.technicianId}</option>)}
    </select></label>
    <label>Próxima revisión (km)<input className={input} name="serviceKm" type="number" min={0} max={9999999} defaultValue={vehicle?.service_km ?? ''} /></label>
    <label>Próxima ITV<input className={input} name="itv" type="date" defaultValue={vehicle?.itv ?? ''} /></label>
    <label>Vencimiento del seguro<input className={input} name="insurance" type="date" defaultValue={vehicle?.insurance ?? ''} /></label>
    <label className="flex gap-2"><input name="workshop" value="yes" type="checkbox" defaultChecked={vehicle?.workshop} /> En taller</label>
    <label>Nota de taller<input className={input} name="workshopNote" maxLength={500} defaultValue={vehicle?.workshop_note} /></label>
    <button className="rounded-lg bg-blue-950 px-3 py-2 text-white">Guardar furgoneta</button>
  </form>;
}

export default async function ServiceVehicles({ technician, result, params }: { params:Record<string,string|undefined>; technician?: string; result?: string }) {
  const fleet = await vehicles(technician);
  const reports = await Promise.all(fleet.map(vehicle => vehicleReadings(vehicle.plate)));
  const today = madridDate();
  const week = vehicleWeek(today);
  const soon = new Date(Date.parse(today + 'T00:00:00Z') + 30 * 86400000).toISOString().slice(0, 10);
  const recorded = reports.filter(history => history.some(reading => reading.week === week)).length;
  const messages: Record<string,string> = {
    guardado: 'Registro guardado.', datos: 'Revisa los campos. Para una lectura, adjunta una foto válida.',
    registrado: 'Esta furgoneta ya tiene una lectura para esta semana.',
    conflicto: 'No se pudo guardar. Revisa si la matrícula ya está registrada.',
  };
  return <section className={technician?'space-y-4':'adm-area space-y-5'}>
    {technician?<h2 className="text-xl font-bold">Vehículos</h2>:<><Heading view="vehiculos" note={'Semana del '+week.split('-').reverse().join('/')}/>
    <Metrics items={[[ 'Furgonetas',fleet.length],['Lecturas registradas',recorded],['Lecturas pendientes',fleet.filter((v,i)=>v.technician_id&&!v.workshop&&!reports[i].some(r=>r.week===week)).length],['En taller',fleet.filter(v=>v.workshop).length]]}/></>}
    <VehicleDay params={params} technician={technician} fleet={fleet}/>
    {result && messages[result] && <p role="status">{messages[result]}</p>}
    {technician&&<section className={card}><h3 className="font-bold">Lecturas de la semana</h3>
      <p>{recorded} registradas · {fleet.filter((vehicle, i) => vehicle.technician_id && !vehicle.workshop && !reports[i].some(reading => reading.week === week)).length} pendientes · {fleet.filter(vehicle => vehicle.workshop).length} en taller</p>
      <p className="text-sm text-slate-600">Registra el kilometraje y una foto el primer día que uses la furgoneta esta semana.</p>
    </section>}
    {!technician && <details className={card}><summary className="cursor-pointer font-bold">Añadir furgoneta</summary><VehicleFields /></details>}
    {!fleet.length && <p>{technician ? 'Sin asignación fija para la lectura semanal. Puedes registrar arriba el vehículo que uses hoy.' : 'Aún no hay furgonetas registradas.'}</p>}
    {fleet.map((vehicle, i) => {
      const history = reports[i];
      const latest = history[0];
      const done = history.some(reading => reading.week === week);
      const distance = latest && vehicle.service_km !== null ? vehicle.service_km - latest.km : null;
      const prior = history[1];
      const span = latest && prior ? (Date.parse(latest.recorded_at) - Date.parse(prior.recorded_at)) / 86400000 : 0;
      const pace = latest && prior && span > 0 ? (latest.km - prior.km) / span : 0;
      const forecastDays = distance !== null && distance > 0 && pace > 0 ? Math.ceil(distance / pace) : 0;
      const forecast = forecastDays > 0 && forecastDays <= 365 && latest
        ? new Date(Date.parse(latest.recorded_at) + forecastDays * 86400000) : null;
      return <article key={vehicle.plate} className={card}>
        <h3 className="font-bold">{vehicle.plate} · {vehicle.model}</h3>
        <p>{vehicle.technician_id || 'Sin asignar'} · {vehicle.workshop ? 'En taller' : 'Disponible'}{vehicle.workshop_note && ' · ' + vehicle.workshop_note}</p>
        <p>{done ? 'Lectura registrada esta semana' : vehicle.workshop ? 'Lectura exenta' : vehicle.technician_id ? 'Lectura pendiente' : 'Pendiente de asignación'}</p>
        {latest && <p>{latest.km.toLocaleString('es-ES')} km · {latest.operator_name} · {formatWorkTime(latest.recorded_at)}</p>}
        {latest && prior && latest.km < prior.km && <p className="font-semibold text-amber-800">Revisar lectura: kilometraje inferior al anterior.</p>}
        {distance !== null && <p className={distance <= 1000 ? 'font-semibold text-amber-800' : ''}>
          {distance <= 0 ? 'Revisión por kilometraje vencida' : 'Quedan ' + distance.toLocaleString('es-ES') + ' km para la revisión'}
        </p>}
        {forecast && <p className="text-sm">Fecha estimada de revisión · {forecast.toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid' })}</p>}
        <div className="flex flex-wrap gap-4 text-sm">
          <p className={vehicle.itv && vehicle.itv <= soon ? 'font-semibold text-amber-800' : ''}>ITV · {vehicle.itv || 'Sin fecha'}</p>
          <p className={vehicle.insurance && vehicle.insurance <= soon ? 'font-semibold text-amber-800' : ''}>Seguro · {vehicle.insurance || 'Sin fecha'}</p>
        </div>
        {technician && !done && !vehicle.workshop && <form action={saveReading} className="space-y-3">
          <input type="hidden" name="plate" value={vehicle.plate} />
          <label>Kilómetros<input className={input} name="km" type="number" min={0} max={9999999} required /></label>
          <VehiclePhoto />
        </form>}
        {!technician && <>
          <details><summary className="cursor-pointer font-semibold">Editar ficha</summary><VehicleFields vehicle={vehicle} /></details>
          {!!history.length && <details><summary className="cursor-pointer font-semibold">Historial de lecturas</summary><ul>
            {history.map(reading => <li key={reading.week} className="border-t py-2 text-sm">
              {formatWorkTime(reading.recorded_at)} · {reading.km.toLocaleString('es-ES')} km · {reading.technician_id} · {reading.operator_name}{' '}
              <a className="underline" href={'/servicio-tecnico/vehiculos/foto?' + new URLSearchParams({ matricula: vehicle.plate, semana: reading.week })}>Ver foto</a>
            </li>)}
          </ul></details>}
        </>}
      </article>;
    })}
    {technician && <Link className="underline" href="/servicio-tecnico?vista=ordenes">Volver a Mis órdenes</Link>}
  </section>;
}

export async function VehicleReadingReminder({ technician }: { technician: string }) {
  const fleet = (await vehicles(technician)).filter(vehicle => !vehicle.workshop);
  const week = vehicleWeek(madridDate());
  const histories = await Promise.all(fleet.map(vehicle => vehicleReadings(vehicle.plate)));
  if (!histories.some(history => !history.some(reading => reading.week === week))) return null;
  return <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
    Tienes una lectura semanal pendiente. <Link className="font-semibold underline" href={base}>Registrar kilómetros y foto</Link>
  </p>;
}
