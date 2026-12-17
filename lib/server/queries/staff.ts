import "server-only";
import { CATEGORY_LABELS, type LicenseCategory } from "@/lib/categories";
import { addDays, minutesBetween, startOfWeek, toDateKey, utcRange } from "@/lib/dates";
import { examProgress, type ExamProgress } from "@/lib/exams";
import { codeProgress, RECENT_TESTS } from "@/lib/progress";
import type { AppointmentDTO } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db } from "../db";
import { loginEmail } from "../password";
import { listAppointments, listExamAttempts } from "./appointments";

// --- Direction ---------------------------------------------------------------

export function getDirectionOverview(now = new Date()) {
  const conn = db();
  const nowIso = now.toISOString();
  const today = toDateKey(now);
  const weekStart = startOfWeek(today);
  const week = utcRange(weekStart, addDays(weekStart, 7));
  const monthKey = today.slice(0, 8) + "01";
  const [y, m] = monthKey.split("-").map(Number);
  const nextMonthKey = new Date(Date.UTC(y!, m!, 1)).toISOString().slice(0, 10);
  const month = utcRange(monthKey, nextMonthKey);

  const { activeStudents } = conn
    .prepare("SELECT COUNT(*) AS activeStudents FROM users WHERE role = 'eleve' AND active = 1")
    .get() as { activeStudents: number };

  const { newStudents } = conn
    .prepare("SELECT COUNT(*) AS newStudents FROM student_profiles WHERE registered_at >= ? AND registered_at < ?")
    .get(month.start, month.end) as { newStudents: number };

  const weekCounts = Object.fromEntries(
    (
      conn
        .prepare(
          `SELECT status, COUNT(*) AS n FROM appointments
            WHERE starts_at >= ? AND starts_at < ? AND status != 'annule' GROUP BY status`,
        )
        .all(week.start, week.end) as { status: string; n: number }[]
    ).map((r) => [r.status, r.n]),
  ) as Record<string, number>;

  const { revenue } = conn
    .prepare(
      `SELECT COALESCE(SUM(amount_millimes), 0) AS revenue FROM payments
        WHERE amount_millimes > 0 AND cancelled_at IS NULL AND paid_at >= ? AND paid_at < ?`,
    )
    .get(month.start, month.end) as { revenue: number };

  const debtors = (
    conn
      .prepare(
        `SELECT u.id, u.first_name, u.last_name, SUM(p.amount_millimes) AS balance
           FROM payments p JOIN users u ON u.id = p.student_id
          WHERE p.cancelled_at IS NULL
          GROUP BY u.id HAVING balance < 0 ORDER BY balance ASC`,
      )
      .all() as { id: number; first_name: string; last_name: string; balance: number }[]
  ).map((r) => ({ id: r.id, name: fullName(r.first_name, r.last_name), balance: r.balance / 1000 }));

  const { averageScore } = conn
    .prepare(
      `SELECT AVG(score) AS averageScore
         FROM (SELECT score, ROW_NUMBER() OVER (PARTITION BY student_id ORDER BY taken_at DESC, id DESC) AS rank
                 FROM code_tests WHERE cancelled_at IS NULL)
        WHERE rank = 1`,
    )
    .get() as { averageScore: number | null };

  // A group Code class is stored once per candidate but is one session for its instructor:
  // it counts once, as done as soon as one candidate's attendance is recorded (MIN: 'effectue' < 'planifie').
  const workload = (
    conn
      .prepare(
        `SELECT i.id, i.first_name, i.last_name,
                COALESCE(SUM(CASE WHEN a.status = 'effectue' THEN (julianday(a.ends_at) - julianday(a.starts_at)) * 1440 END), 0) AS done,
                COALESCE(SUM(CASE WHEN a.status = 'planifie' THEN (julianday(a.ends_at) - julianday(a.starts_at)) * 1440 END), 0) AS planned,
                COUNT(a.starts_at) AS lessons
           FROM users i
           LEFT JOIN (SELECT instructor_id, starts_at, ends_at, MIN(status) AS status
                        FROM appointments
                       WHERE starts_at >= ? AND starts_at < ? AND status IN ('effectue', 'planifie')
                       GROUP BY instructor_id, starts_at, ends_at, CASE WHEN kind = 'code' THEN 'code' ELSE id END) a
                  ON a.instructor_id = i.id
          WHERE i.role = 'instructeur' AND i.active = 1
          GROUP BY i.id ORDER BY i.first_name`,
      )
      .all(week.start, week.end) as { id: number; first_name: string; last_name: string; done: number; planned: number; lessons: number }[]
  ).map((r) => ({
    id: r.id,
    name: fullName(r.first_name, r.last_name),
    doneMinutes: Math.round(r.done),
    plannedMinutes: Math.round(r.planned),
    lessons: r.lessons,
  }));

  const todayRange = utcRange(today, addDays(today, 1));
  const toValidate = listAppointments({ to: nowIso, statuses: ["planifie"] }).filter((a) => a.endsAt <= nowIso);

  return {
    today,
    kpis: {
      activeStudents,
      newStudents,
      weekDone: weekCounts.effectue ?? 0,
      weekPlanned: weekCounts.planifie ?? 0,
      weekAbsent: weekCounts.absent ?? 0,
      monthRevenue: revenue / 1000,
      outstanding: debtors.reduce((sum, d) => sum + d.balance, 0),
      averageScore: averageScore == null ? null : Math.round(averageScore),
    },
    workload,
    todayAppointments: listAppointments({ from: todayRange.start, to: todayRange.end }),
    upcomingExams: listAppointments({
      from: nowIso,
      statuses: ["planifie"],
      kinds: ["examen_code", "examen_parc", "examen_conduite"],
      limit: 5,
    }),
    recentActivity: listAppointments({ to: nowIso, statuses: ["effectue", "absent"], order: "desc", limit: 6 }),
    debtors,
    toValidateCount: toValidate.length,
  };
}

// --- Students directory --------------------------------------------------------

export type StudentRow = {
  id: number;
  name: string;
  /** Null without a login. */
  email: string | null;
  phone: string | null;
  cin: string | null;
  category: LicenseCategory;
  codeProgress: number;
  lastScore: number | null;
  /** Completed practical training (Parc + Conduite sessions). */
  minutesDone: number;
  hoursRequired: number;
  nextAppointment: string | null;
  exams: ExamProgress;
  balance: number | null; // null when the viewer may not see finances
};

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function listStudentsDirectory(options: {
  query?: string;
  /** Restrict to students this instructor has taught or will teach. */
  instructorId?: number;
  includeFinance: boolean;
  now?: Date;
}): StudentRow[] {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const rows = db()
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, p.cin,
              COALESCE(p.license, 'B') AS category,
              COALESCE(p.hours_required, 20) AS hours_required,
              (SELECT COALESCE(SUM((julianday(a.ends_at) - julianday(a.starts_at)) * 1440), 0)
                 FROM appointments a
                WHERE a.student_id = u.id AND a.kind IN ('parc', 'conduite') AND a.status = 'effectue') AS minutes_done,
              (SELECT MIN(a.starts_at) FROM appointments a
                WHERE a.student_id = u.id AND a.status = 'planifie' AND a.starts_at >= :now) AS next_at,
              (SELECT COALESCE(SUM(amount_millimes), 0) FROM payments WHERE student_id = u.id AND cancelled_at IS NULL) AS balance,
              (SELECT score FROM code_tests WHERE student_id = u.id AND cancelled_at IS NULL
                ORDER BY taken_at DESC, id DESC LIMIT 1) AS last_score,
              (SELECT AVG(score) FROM (SELECT score FROM code_tests WHERE student_id = u.id AND cancelled_at IS NULL
                ORDER BY taken_at DESC, id DESC LIMIT ${RECENT_TESTS})) AS average_score
         FROM users u
         LEFT JOIN student_profiles p ON p.user_id = u.id
        WHERE u.role = 'eleve' AND u.active = 1
          AND (:instructorId IS NULL OR EXISTS (
                SELECT 1 FROM appointments a WHERE a.student_id = u.id AND a.instructor_id = :instructorId))
        ORDER BY u.first_name, u.last_name`,
    )
    .all({ now: nowIso, instructorId: options.instructorId ?? null }) as {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone: string | null;
    cin: string | null;
    category: LicenseCategory;
    hours_required: number;
    minutes_done: number;
    next_at: string | null;
    balance: number;
    last_score: number | null;
    average_score: number | null;
  }[];

  const needle = options.query ? normalize(options.query.trim()) : "";
  const attemptsByStudent = Map.groupBy(listExamAttempts(), (a) => a.studentId);

  return rows
    .map((r) => ({ ...r, exams: examProgress(attemptsByStudent.get(r.id) ?? [], now) }))
    .map((r) => ({
      id: r.id,
      name: fullName(r.first_name, r.last_name),
      email: loginEmail(r.email),
      phone: r.phone,
      cin: r.cin,
      category: r.category,
      codeProgress: codeProgress(r.average_score, r.exams),
      lastScore: r.last_score,
      minutesDone: Math.round(r.minutes_done),
      hoursRequired: r.hours_required,
      nextAppointment: r.next_at,
      exams: r.exams,
      balance: options.includeFinance ? r.balance / 1000 : null,
    }))
    .filter((s) => {
      if (!needle) return true;
      // Phone numbers and CINs match with or without spaces.
      const haystack = normalize(`${s.name} ${s.email ?? ""} ${s.phone ?? ""} ${s.cin ?? ""} ${CATEGORY_LABELS[s.category]}`);
      return haystack.includes(needle) || haystack.replace(/\s/g, "").includes(needle.replace(/\s/g, ""));
    });
}

/** Whether the instructor has (or had) any appointment with the student. */
export function instructorTeachesStudent(instructorId: number, studentId: number) {
  return Boolean(
    db().prepare("SELECT 1 FROM appointments WHERE instructor_id = ? AND student_id = ? LIMIT 1").get(instructorId, studentId),
  );
}

// --- Instructor planning ---------------------------------------------------------

export function getInstructorPlanning(instructorId: number, weekKey: string, now = new Date()) {
  const nowIso = now.toISOString();
  const weekStart = startOfWeek(weekKey);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const range = utcRange(weekStart, addDays(weekStart, 7));

  const weekAppointments = listAppointments({
    instructorId,
    from: range.start,
    to: range.end,
    statuses: ["planifie", "effectue", "absent"],
  });

  const byDay: Record<string, AppointmentDTO[]> = Object.fromEntries(days.map((d) => [d, []]));
  for (const a of weekAppointments) byDay[toDateKey(new Date(a.startsAt))]?.push(a);

  const toValidate = listAppointments({ instructorId, to: nowIso, statuses: ["planifie"] }).filter(
    (a) => a.endsAt <= nowIso,
  );

  const today = toDateKey(now);
  const todayRange = utcRange(today, addDays(today, 1));
  const todayAppointments = listAppointments({
    instructorId,
    from: todayRange.start,
    to: todayRange.end,
    statuses: ["planifie", "effectue", "absent"],
  });

  // A group Code class is one session for the instructor, however many candidates attend.
  const oncePerClass = (list: AppointmentDTO[]) => [
    ...new Map(list.map((a) => [a.kind === "code" ? `code ${a.startsAt} ${a.endsAt}` : a.id, a])).values(),
  ];
  const sumMinutes = (list: AppointmentDTO[]) =>
    oncePerClass(list).reduce((sum, a) => sum + minutesBetween(a.startsAt, a.endsAt), 0);

  return {
    weekStart,
    days,
    byDay,
    toValidate,
    todayAppointments,
    stats: {
      weekMinutes: sumMinutes(weekAppointments.filter((a) => a.status !== "absent")),
      weekDoneMinutes: sumMinutes(weekAppointments.filter((a) => a.status === "effectue")),
      weekLessons: oncePerClass(weekAppointments).length,
      students: new Set(weekAppointments.map((a) => a.student.id)).size,
    },
  };
}
