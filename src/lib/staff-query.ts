import { AttendanceStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export interface EmployeeDTO {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  designation: string;
  joiningDate: string;
  baseSalary: string;
  isActive: boolean;
}

export interface MonthlyAttendanceSummary {
  present: number;
  halfDay: number;
  absent: number;
  leave: number;
  effectiveDays: number;
}

export interface SalaryRecordDTO {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  workingDays: number;
  presentDays: string;
  baseSalary: string;
  attendanceDeduction: string;
  bonus: string;
  advanceDeduction: string;
  otherDeductions: string;
  netSalary: string;
  paidAmount: string;
  status: string;
  notes: string | null;
  payments: Array<{
    id: string;
    amount: string;
    method: string;
    paymentDate: string;
    reference: string | null;
  }>;
}

export interface StaffOverviewPayload {
  date: string;
  month: number;
  year: number;
  daysInMonth: number;
  employees: EmployeeDTO[];
  dayAttendance: Record<string, AttendanceStatus>;
  monthlySummaryByEmployee: Record<string, MonthlyAttendanceSummary>;
  salariesByEmployee: Record<string, SalaryRecordDTO>;
}

/**
 * Loads staff profiles, daily attendance for `dateParam`, and monthly attendance + payroll
 * summaries for `month`/`year`.
 */
export async function getStaffOverview(options?: {
  date?: string | null;
  month?: number | null;
  year?: number | null;
}): Promise<StaffOverviewPayload> {
  const now = new Date();
  const defaultDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  const date =
    options?.date && /^\d{4}-\d{2}-\d{2}$/.test(options.date) ? options.date : defaultDate;
  const month =
    options?.month && options.month >= 1 && options.month <= 12
      ? options.month
      : now.getMonth() + 1;
  const year =
    options?.year && options.year >= 2020 && options.year <= 2100
      ? options.year
      : now.getFullYear();

  const daysInMonth = new Date(year, month, 0).getDate();
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month - 1, daysInMonth));
  const dayDate = new Date(`${date}T00:00:00.000Z`);

  const [employeesRaw, dayAttRaw, monthAttRaw, salariesRaw] = await Promise.all([
    prisma.employee.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    prisma.attendance.findMany({
      where: { date: dayDate },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: monthStart, lte: monthEnd } },
    }),
    prisma.salary.findMany({
      where: { month, year },
      include: {
        payments: {
          orderBy: { paymentDate: "desc" },
        },
      },
    }),
  ]);

  const employees: EmployeeDTO[] = employeesRaw.map((e) => ({
    id: e.id,
    name: e.name,
    phone: e.phone,
    email: e.email,
    address: e.address,
    designation: e.designation,
    joiningDate: e.joiningDate.toISOString().slice(0, 10),
    baseSalary: e.baseSalary.toFixed(2),
    isActive: e.isActive,
  }));

  const dayAttendance: Record<string, AttendanceStatus> = {};
  for (const row of dayAttRaw) {
    dayAttendance[row.employeeId] = row.status;
  }

  const monthlySummaryByEmployee: Record<string, MonthlyAttendanceSummary> = {};
  for (const e of employees) {
    monthlySummaryByEmployee[e.id] = {
      present: 0,
      halfDay: 0,
      absent: 0,
      leave: 0,
      effectiveDays: 0,
    };
  }

  for (const row of monthAttRaw) {
    const bucket = monthlySummaryByEmployee[row.employeeId] ?? {
      present: 0,
      halfDay: 0,
      absent: 0,
      leave: 0,
      effectiveDays: 0,
    };
    if (row.status === AttendanceStatus.PRESENT) {
      bucket.present += 1;
      bucket.effectiveDays += 1;
    } else if (row.status === AttendanceStatus.HALF_DAY) {
      bucket.halfDay += 1;
      bucket.effectiveDays += 0.5;
    } else if (row.status === AttendanceStatus.ABSENT) {
      bucket.absent += 1;
    } else if (row.status === AttendanceStatus.LEAVE) {
      bucket.leave += 1;
      bucket.effectiveDays += 1;
    }
    monthlySummaryByEmployee[row.employeeId] = bucket;
  }

  const salariesByEmployee: Record<string, SalaryRecordDTO> = {};
  for (const s of salariesRaw) {
    salariesByEmployee[s.employeeId] = {
      id: s.id,
      employeeId: s.employeeId,
      month: s.month,
      year: s.year,
      workingDays: s.workingDays,
      presentDays: s.presentDays.toString(),
      baseSalary: s.baseSalary.toFixed(2),
      attendanceDeduction: s.attendanceDeduction.toFixed(2),
      bonus: s.bonus.toFixed(2),
      advanceDeduction: s.advanceDeduction.toFixed(2),
      otherDeductions: s.otherDeductions.toFixed(2),
      netSalary: s.netSalary.toFixed(2),
      paidAmount: s.paidAmount.toFixed(2),
      status: s.status,
      notes: s.notes,
      payments: s.payments.map((p) => ({
        id: p.id,
        amount: p.amount.toFixed(2),
        method: p.method,
        paymentDate: p.paymentDate.toISOString(),
        reference: p.reference,
      })),
    };
  }

  return {
    date,
    month,
    year,
    daysInMonth,
    employees,
    dayAttendance,
    monthlySummaryByEmployee,
    salariesByEmployee,
  };
}
