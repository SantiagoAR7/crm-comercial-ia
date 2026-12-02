'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getServiceAccess } from './service-access';
import { technicianOptions } from './technician-accounts';
import { technicianDayName } from './service-technician-day';
import { madridDate } from './service-refrigerant';
import { validCoverageDate } from './service-coverage';
import { query } from './service-store';
import { vehicles, vehicleWeek } from './service-vehicle-store';

const base = '/servicio-tecnico?vista=vehiculos';

function field(form: FormData, key: string, max: number) {
  const value = form.get(key);
  return typeof value === 'string' && value.length <= max ? value.trim() : '';
}

export async function saveVehicle(form: FormData) {
  if ((await getServiceAccess())?.role !== 'admin') redirect('/servicio-tecnico/login');
  const plate = field(form, 'plate', 15).toUpperCase();
  const model = field(form, 'model', 120);
  const technician_id = field(form, 'technician', 120);
  const itv = field(form, 'itv', 10);
  const insurance = field(form, 'insurance', 10);
  const service = field(form, 'serviceKm', 7);
  if (!/^[A-Z0-9-]{3,15}$/.test(plate) || !model || (technician_id && !technicianOptions().some(option => option.technicianId === technician_id))
    || (service && !/^\d{1,7}$/.test(service)) || (itv && !validCoverageDate(itv))
    || (insurance && !validCoverageDate(insurance))) redirect(base + '&resultado=datos');
  const existing = field(form, 'existing', 15);
  if (existing && existing !== plate) redirect(base + '&resultado=datos');
  const data = {
    plate, model, technician_id, itv: itv || null, insurance: insurance || null,
    workshop: form.get('workshop') === 'yes', workshop_note: field(form, 'workshopNote', 500),
    service_km: service ? Number(service) : null,
  };
  const result = await query('service_vehicles', existing ? { plate: 'eq.' + existing } : { on_conflict: 'plate' }, {
    method: existing ? 'PATCH' : 'POST',
    headers: { Prefer: existing ? 'return=representation' : 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(data),
  }).catch(() => []);
  revalidatePath('/servicio-tecnico');
  redirect(base + (result.length ? '&resultado=guardado' : '&resultado=conflicto'));
}

export async function saveReading(form: FormData) {
  const access = await getServiceAccess();
  if (!access || access.role !== 'technician') redirect('/servicio-tecnico/login');
  const position = access.account.technicianId;
  const plate = field(form, 'plate', 15);
  const vehicle = (await vehicles(position)).find(item => item.plate === plate && !item.workshop);
  const day = madridDate();
  const name = await technicianDayName(position, day);
  const raw = field(form, 'km', 7);
  const photo = form.get('photo');
  if (!vehicle || !name || !/^\d{1,7}$/.test(raw) || !(photo instanceof File) || photo.size < 4 || photo.size > 500_000) {
    redirect(base + '&resultado=datos');
  }
  const bytes = Buffer.from(await photo.arrayBuffer());
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) redirect(base + '&resultado=datos');
  const rows = await query('service_vehicle_readings', { on_conflict: 'plate,week' }, {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ plate, week: vehicleWeek(day), km: Number(raw), technician_id: position, operator_name: name, photo: bytes.toString('base64') }),
  });
  revalidatePath('/servicio-tecnico');
  redirect(base + (rows.length ? '&resultado=guardado' : '&resultado=registrado'));
}
