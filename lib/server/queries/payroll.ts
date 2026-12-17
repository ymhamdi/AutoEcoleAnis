import "server-only";
import { PHASES, type Phase } from "@/lib/appointments";
import type { LicenseCategory } from "@/lib/categories";
import { minutesBetween, toDateKey } from "@/lib/dates";
import { netAfterDeductions, tauxHoraire, type AdvanceDTO, type PayLine, type PayrollMonth, type SettlementDTO } from "@/lib/payroll";
import type { Ref } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db, nowIso } from "../db";

// Settlements are chronological per instructor: months are settled in order, and
// a settled month never changes. Sessions completed or advances given afterwards go
// to the next one.

const monthOf = (iso: string) => toDateKey(new Date(iso)).slice(0, 7);
const millimes = (dinars: number) => Math.round(dinars * 1000);

type Person = { first: string | null; last: string | null };
const personName = (p: Person) => (p.first ? fullName(p.first, p.last ?? "") : null);

type SessionRow = { kind: Phase; starts_at: string; ends_at: string; category: LicenseCategory };

/** Completed sessions of an instructor (everyone's when null), a group Code class counted once. */
function completedSessions(instructorId: number | null): PayLine[] {
  const rows = db()
    .prepare(
      `SELECT a.kind, a.starts_at, a.ends_at, COALESCE(v.category, sp.license, 'B') AS category
         FROM appointments a
         LEFT JOIN vehicles v ON v.id = a.vehicle_id
         LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
        WHERE a.status = 'effectue' AND a.kind IN ('code', 'parc', 'conduite') AND a.instructor_id IS NOT NULL
          AND (:instructorId IS NULL OR a.instructor_id = :instructorId)
        GROUP BY a.instructor_id, a.starts_at, a.ends_at, CASE WHEN a.kind = 'code' THEN 'code' ELSE a.id END
        ORDER BY a.starts_at`,
    )
    .all({ instructorId }) as SessionRow[];

  return rows.map((r) => {
    const category = r.kind === "code" ? "B" : r.category;
    const minutes = minutesBetween(r.starts_at, r.ends_at);
    const rate = tauxHoraire(r.kind, category);
    return {
      kind: r.kind,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      category,
      minutes,
      rate,
      amount: Math.round((minutes * rate * 1000) / 60) / 1000,
      late: false,
    };
  });
}

const lineKey = (l: Pick<PayLine, "kind" | "startsAt" | "endsAt">) => `${l.kind} ${l.startsAt} ${l.endsAt}`;

type SettlementRow = {
  id: number;
  instructor_id: number;
  first_name: string;
  last_name: string;
  month: string;
  minutes: number;
  gross_millimes: number;
  advances_millimes: number;
  carried_in_millimes: number;
  net_millimes: number;
  carried_out_millimes: number;
  settled_at: string;
  settler_first: string | null;
  settler_last: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  canceller_first: string | null;
  canceller_last: string | null;
};

function settlementRows(instructorId: number | null): SettlementRow[] {
  return db()
    .prepare(
      `SELECT s.*, u.first_name, u.last_name,
              (SELECT COALESCE(SUM(l.minutes), 0) FROM payroll_lines l WHERE l.settlement_id = s.id) AS minutes,
              b.first_name AS settler_first, b.last_name AS settler_last,
              c.first_name AS canceller_first, c.last_name AS canceller_last
         FROM payroll_settlements s
         JOIN users u ON u.id = s.instructor_id
         LEFT JOIN users b ON b.id = s.settled_by
         LEFT JOIN users c ON c.id = s.cancelled_by
        WHERE :instructorId IS NULL OR s.instructor_id = :instructorId
        ORDER BY s.month DESC, s.settled_at DESC`,
    )
    .all({ instructorId }) as SettlementRow[];
}

const toSettlement = (r: SettlementRow): SettlementDTO => ({
  id: r.id,
  instructor: { id: r.instructor_id, name: fullName(r.first_name, r.last_name) },
  month: r.month,
  minutes: r.minutes,
  gross: r.gross_millimes / 1000,
  net: r.net_millimes / 1000,
  settledAt: r.settled_at,
  settledBy: personName({ first: r.settler_first, last: r.settler_last }),
  cancelled: r.cancelled_at
    ? { at: r.cancelled_at, reason: r.cancel_reason ?? "", by: personName({ first: r.canceller_first, last: r.canceller_last }) }
    : null,
});

/** Every settlement recorded, cancelled ones included, latest month first. */
export function listSettlements(instructorId: number | null = null): SettlementDTO[] {
  return settlementRows(instructorId).map(toSettlement);
}

/** Last month settled for an instructor ("2026-11"), or null. */
export function lastSettledMonth(instructorId: number): string | null {
  const { month } = db()
    .prepare("SELECT MAX(month) AS month FROM payroll_settlements WHERE instructor_id = ? AND cancelled_at IS NULL")
    .get(instructorId) as { month: string | null };
  return month;
}

type Advance = AdvanceDTO & { settlementId: number | null };

/** settlementId: the settlement that deducted the advance, null when that one was cancelled. */
function listAdvances(instructorId: number): Advance[] {
  const rows = db()
    .prepare(
      `SELECT a.id, a.amount_millimes, a.paid_on, a.cancelled_at, a.cancel_reason, s.id AS settlement_id,
              r.first_name AS recorder_first, r.last_name AS recorder_last,
              c.first_name AS canceller_first, c.last_name AS canceller_last
         FROM instructor_advances a
         LEFT JOIN users r ON r.id = a.recorded_by
         LEFT JOIN users c ON c.id = a.cancelled_by
         LEFT JOIN payroll_settlements s ON s.id = a.settlement_id AND s.cancelled_at IS NULL
        WHERE a.instructor_id = ?
        ORDER BY a.paid_on DESC, a.id DESC`,
    )
    .all(instructorId) as {
    id: number;
    amount_millimes: number;
    paid_on: string;
    settlement_id: number | null;
    cancelled_at: string | null;
    cancel_reason: string | null;
    recorder_first: string | null;
    recorder_last: string | null;
    canceller_first: string | null;
    canceller_last: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    amount: r.amount_millimes / 1000,
    date: r.paid_on,
    settlementId: r.settlement_id,
    recordedBy: personName({ first: r.recorder_first, last: r.recorder_last }),
    cancelled: r.cancelled_at
      ? { at: r.cancelled_at, reason: r.cancel_reason ?? "", by: personName({ first: r.canceller_first, last: r.canceller_last }) }
      : null,
  }));
}

/** Past sessions (exams left out) of a month that nobody has marked as done or absent. */
function countToValidate(instructorId: number, month: string) {
  const rows = db()
    .prepare(
      `SELECT DISTINCT kind, starts_at, ends_at FROM appointments
        WHERE instructor_id = ? AND status = 'planifie' AND kind IN ('code', 'parc', 'conduite') AND ends_at <= ?`,
    )
    .all(instructorId, nowIso()) as { starts_at: string }[];
  return rows.filter((r) => monthOf(r.starts_at) === month).length;
}

function summarize(lines: PayLine[]) {
  const minutesByPhase = Object.fromEntries(PHASES.map((p) => [p, 0])) as Record<Phase, number>;
  const byRate = new Map<number, { rate: number; minutes: number; millimes: number }>();
  let gross = 0;
  const late = { minutes: 0, millimes: 0 };
  for (const l of lines) {
    const amount = millimes(l.amount);
    minutesByPhase[l.kind] += l.minutes;
    gross += amount;
    const group = byRate.get(l.rate) ?? { rate: l.rate, minutes: 0, millimes: 0 };
    byRate.set(l.rate, { rate: l.rate, minutes: group.minutes + l.minutes, millimes: group.millimes + amount });
    if (l.late) {
      late.minutes += l.minutes;
      late.millimes += amount;
    }
  }
  return {
    minutesByPhase,
    byRate: [...byRate.values()]
      .sort((a, b) => a.rate - b.rate)
      .map((g) => ({ rate: g.rate, minutes: g.minutes, amount: g.millimes / 1000 })),
    grossMillimes: gross,
    late: { minutes: late.minutes, amount: late.millimes / 1000 },
  };
}

/** Pay of one instructor for one month ("2026-12"): the recorded settlement, or what it would be now. */
export function getPayrollMonth(instructor: Ref, month: string): PayrollMonth {
  const settlements = settlementRows(instructor.id).filter((s) => !s.cancelled_at);
  const lastSettled = settlements[0]?.month ?? null;
  const settled = settlements.find((s) => s.month === month);
  const allAdvances = listAdvances(instructor.id);
  const cancelledAdvances = allAdvances.filter((a) => a.cancelled && a.date.slice(0, 7) === month);
  const base = { instructor, month, toValidate: countToValidate(instructor.id, month) };

  if (settled) {
    const lines = (
      db()
        .prepare(
          `SELECT kind, starts_at, ends_at, category, minutes, rate_millimes, amount_millimes
             FROM payroll_lines WHERE settlement_id = ? ORDER BY starts_at`,
        )
        .all(settled.id) as (SessionRow & { minutes: number; rate_millimes: number; amount_millimes: number })[]
    ).map((l) => ({
      kind: l.kind,
      startsAt: l.starts_at,
      endsAt: l.ends_at,
      category: l.category,
      minutes: l.minutes,
      rate: l.rate_millimes / 1000,
      amount: l.amount_millimes / 1000,
      late: monthOf(l.starts_at) < month,
    }));
    const { minutesByPhase, byRate, late } = summarize(lines);
    return {
      ...base,
      lines,
      minutesByPhase,
      byRate,
      late,
      gross: settled.gross_millimes / 1000,
      advances: [...allAdvances.filter((a) => a.settlementId === settled.id), ...cancelledAdvances],
      advancesTotal: settled.advances_millimes / 1000,
      carriedIn: settled.carried_in_millimes / 1000,
      net: settled.net_millimes / 1000,
      carriedOut: settled.carried_out_millimes / 1000,
      blockedBy: null,
      settlement: { ...toSettlement(settled), isLast: settled.month === lastSettled },
      closed: false,
    };
  }

  // Not settled: sessions not paid and advances not deducted yet, from this month or
  // left over from settled ones.
  const paid = new Set(
    (
      db()
        .prepare(
          `SELECT l.kind, l.starts_at AS startsAt, l.ends_at AS endsAt
             FROM payroll_lines l JOIN payroll_settlements s ON s.id = l.settlement_id
            WHERE s.instructor_id = ? AND s.cancelled_at IS NULL`,
        )
        .all(instructor.id) as Pick<PayLine, "kind" | "startsAt" | "endsAt">[]
    ).map(lineKey),
  );
  const unpaid = completedSessions(instructor.id).filter((l) => !paid.has(lineKey(l)));
  const closed = lastSettled !== null && month < lastSettled;
  const isOpen = (m: string) => lastSettled === null || m > lastSettled;

  const pendingAdvances = allAdvances.filter((a) => !a.cancelled && a.settlementId === null);
  const pendingMonths = [...unpaid.map((l) => monthOf(l.startsAt)), ...pendingAdvances.map((a) => a.date.slice(0, 7))]
    .filter((m) => isOpen(m) && m < month)
    .sort();
  const blockedBy = closed ? null : (pendingMonths[0] ?? null);

  const lines = closed
    ? []
    : unpaid.flatMap((l) => {
        const m = monthOf(l.startsAt);
        if (m === month) return [l];
        return !isOpen(m) && !blockedBy ? [{ ...l, late: true }] : [];
      });
  const { minutesByPhase, byRate, grossMillimes, late } = summarize(lines);
  const deducted = closed
    ? []
    : pendingAdvances.filter((a) => {
        const m = a.date.slice(0, 7);
        return m === month || (!isOpen(m) && !blockedBy);
      });
  const advancesMillimes = deducted.reduce((sum, a) => sum + millimes(a.amount), 0);
  const carriedIn = closed || blockedBy ? 0 : (settlements[0]?.carried_out_millimes ?? 0);
  const { net, carriedOut } = netAfterDeductions(grossMillimes, advancesMillimes + carriedIn);

  return {
    ...base,
    lines,
    minutesByPhase,
    byRate,
    late,
    gross: grossMillimes / 1000,
    advances: [...deducted, ...cancelledAdvances],
    advancesTotal: advancesMillimes / 1000,
    carriedIn: carriedIn / 1000,
    net: net / 1000,
    carriedOut: carriedOut / 1000,
    blockedBy,
    settlement: null,
    closed,
  };
}

type InstructorRow = { id: number; first_name: string; last_name: string; active: number };
const INSTRUCTORS = "SELECT id, first_name, last_name, active FROM users WHERE role = 'instructeur'";

/** An instructor, removed or not: what they are owed can still be settled. */
export function getPaidInstructor(id: number): Ref | null {
  const row = db().prepare(`${INSTRUCTORS} AND id = ?`).get(id) as InstructorRow | undefined;
  return row ? { id: row.id, name: fullName(row.first_name, row.last_name) } : null;
}

/** Everyone's pay for a month. Removed instructors stay listed while the month has something of theirs. */
export function listPayrollMonths(month: string): (PayrollMonth & { removed: boolean })[] {
  return (db().prepare(`${INSTRUCTORS} ORDER BY active DESC, first_name, last_name`).all() as InstructorRow[])
    .map((r) => ({ ...getPayrollMonth({ id: r.id, name: fullName(r.first_name, r.last_name) }, month), removed: r.active === 0 }))
    .filter(
      (p) => !p.removed || p.settlement || p.blockedBy || p.lines.length > 0 || p.advances.length > 0 || p.toValidate > 0 || p.carriedIn > 0,
    );
}

/** Gross pay earned by every instructor since 1 January, settled or not, in DT. */
export function grossPayThisYear(today = toDateKey()): number {
  const year = today.slice(0, 4);
  const total = completedSessions(null)
    .filter((l) => monthOf(l.startsAt).startsWith(year))
    .reduce((sum, l) => sum + millimes(l.amount), 0);
  return total / 1000;
}
