import "server-only";
import { toDateKey } from "@/lib/dates";
import { consommation, type FuelLogDTO, type FuelSummary } from "@/lib/fuel";
import { fullName } from "@/lib/utils";
import { db } from "../db";

// Distance since the vehicle's previous fill-up. Cancelled entries are left out,
// so cancelling one corrects the next one's consumption by itself.
const READINGS = /* sql */ `
  readings AS (
    SELECT id, vehicle_id, volume_ml, km - LAG(km) OVER (PARTITION BY vehicle_id ORDER BY filled_on, id) AS distance
      FROM fuel_logs WHERE cancelled_at IS NULL
  )`;

type FuelRow = {
  id: number;
  vehicle_id: number;
  name: string;
  plate: string;
  filled_on: string;
  volume_ml: number;
  amount_millimes: number;
  km: number;
  distance: number | null;
  recorder_first: string | null;
  recorder_last: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  canceller_first: string | null;
  canceller_last: string | null;
};

/** Fill-ups (cancelled ones included, flagged), most recent first. `recordedBy`: only those entered by this user. */
export function listFuelLogs(filters: { recordedBy?: number } = {}): FuelLogDTO[] {
  const rows = db()
    .prepare(
      `WITH ${READINGS}
       SELECT f.id, f.vehicle_id, v.name, v.plate, f.filled_on, f.volume_ml, f.amount_millimes, f.km, r.distance,
              u.first_name AS recorder_first, u.last_name AS recorder_last,
              f.cancelled_at, f.cancel_reason, c.first_name AS canceller_first, c.last_name AS canceller_last
         FROM fuel_logs f
         JOIN vehicles v ON v.id = f.vehicle_id
         LEFT JOIN readings r ON r.id = f.id
         LEFT JOIN users u ON u.id = f.recorded_by
         LEFT JOIN users c ON c.id = f.cancelled_by
        WHERE :recordedBy IS NULL OR f.recorded_by = :recordedBy
        ORDER BY f.filled_on DESC, f.id DESC`,
    )
    .all({ recordedBy: filters.recordedBy ?? null }) as FuelRow[];

  return rows.map((r) => ({
    id: r.id,
    vehicle: { id: r.vehicle_id, name: r.name, plate: r.plate },
    date: r.filled_on,
    litres: r.volume_ml / 1000,
    montant: r.amount_millimes / 1000,
    km: r.km,
    conso: consommation(r.volume_ml / 1000, r.distance),
    recordedBy: r.recorder_first ? fullName(r.recorder_first, r.recorder_last ?? "") : null,
    cancelled: r.cancelled_at
      ? { at: r.cancelled_at, reason: r.cancel_reason ?? "", by: r.canceller_first ? fullName(r.canceller_first, r.canceller_last ?? "") : null }
      : null,
  }));
}

/** Last odometer reading and average consumption of every active vehicle, by vehicle id. */
export function fuelSummaries(): Record<number, FuelSummary> {
  const rows = db()
    .prepare(
      `WITH ${READINGS}
       SELECT v.id,
              (SELECT f.km FROM fuel_logs f WHERE f.vehicle_id = v.id AND f.cancelled_at IS NULL
                ORDER BY f.filled_on DESC, f.id DESC LIMIT 1) AS km,
              SUM(CASE WHEN r.distance > 0 THEN r.volume_ml END) AS volume_ml,
              SUM(CASE WHEN r.distance > 0 THEN r.distance END) AS distance
         FROM vehicles v LEFT JOIN readings r ON r.vehicle_id = v.id
        WHERE v.active = 1
        GROUP BY v.id`,
    )
    .all() as { id: number; km: number | null; volume_ml: number | null; distance: number | null }[];
  return Object.fromEntries(rows.map((r) => [r.id, { km: r.km, consoMoyenne: consommation((r.volume_ml ?? 0) / 1000, r.distance) }]));
}

/** Fuel paid since 1 January, in DT. */
export function fuelCostThisYear(today = toDateKey()): number {
  const { total } = db()
    .prepare("SELECT COALESCE(SUM(amount_millimes), 0) AS total FROM fuel_logs WHERE cancelled_at IS NULL AND filled_on >= ?")
    .get(`${today.slice(0, 4)}-01-01`) as { total: number };
  return total / 1000;
}
