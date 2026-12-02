import { query } from './service-store';

export type Vehicle = {
  plate: string; model: string; technician_id: string; workshop: boolean; workshop_note: string;
  service_km: number | null; itv: string | null; insurance: string | null;
};
export type Reading = { plate: string; week: string; km: number; technician_id: string; operator_name: string; recorded_at: string };

export function vehicleWeek(day: string) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

export function vehicles(technician?: string) {
  return query<Vehicle>('service_vehicles', {
    select: 'plate,model,technician_id,workshop,workshop_note,service_km,itv,insurance', order: 'plate.asc',
    ...(technician ? { technician_id: 'eq.' + technician } : {}),
  });
}

export function vehicleReadings(plate: string) {
  return query<Reading>('service_vehicle_readings', {
    plate: 'eq.' + plate, select: 'plate,week,km,technician_id,operator_name,recorded_at', order: 'week.desc', limit: '12',
  });
}
