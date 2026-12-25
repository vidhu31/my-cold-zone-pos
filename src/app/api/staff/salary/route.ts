import { NextResponse } from "next/server";
import { Prisma, RoleName, SalaryStatus } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { toMoney } from "@/lib/money";
import { salarySaveSchema } from "@/lib/validations/staff";

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = salarySaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid salary calculation." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const salary = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({ where: { id: d.employeeId } });
      if (!employee) {
        throw new Error("EMPLOYEE_NOT_FOUND");
      }

      const existing = await tx.salary.findUnique({
        where: {
          employeeId_month_year: {
            employeeId: d.employeeId,
            month: d.month,
            year: d.year,
          },
        },
      });

      const baseSalary = employee.baseSalary;
      const attendanceDeduction = toMoney(d.attendanceDeduction);
      const bonus = toMoney(d.bonus);
      const advanceDeduction = toMoney(d.advanceDeduction);
      const otherDeductions = toMoney(d.otherDeductions);

      const rawNet = baseSalary
        .sub(attendanceDeduction)
        .add(bonus)
        .sub(advanceDeduction)
        .sub(otherDeductions);

      const netSalary = rawNet.lt(0) ? new Prisma.Decimal(0) : toMoney(rawNet);
      const paidAmount = existing?.paidAmount ?? new Prisma.Decimal(0);

      if (paidAmount.gt(netSalary)) {
        throw new Error("NET_BELOW_PAID");
      }

      const status =
        paidAmount.gte(netSalary)
          ? SalaryStatus.PAID
          : paidAmount.gt(0)
            ? SalaryStatus.PARTIAL
            : SalaryStatus.FINALIZED;

      return tx.salary.upsert({
        where: {
          employeeId_month_year: {
            employeeId: d.employeeId,
            month: d.month,
            year: d.year,
          },
        },
        update: {
          workingDays: d.workingDays,
          presentDays: new Prisma.Decimal(d.presentDays).toDecimalPlaces(2),
          baseSalary,
          attendanceDeduction,
          bonus,
          advanceDeduction,
          otherDeductions,
          netSalary,
          status,
          notes: d.notes || null,
        },
        create: {
          employeeId: d.employeeId,
          month: d.month,
          year: d.year,
          workingDays: d.workingDays,
          presentDays: new Prisma.Decimal(d.presentDays).toDecimalPlaces(2),
          baseSalary,
          attendanceDeduction,
          bonus,
          advanceDeduction,
          otherDeductions,
          netSalary,
          paidAmount: new Prisma.Decimal(0),
          status,
          notes: d.notes || null,
        },
      });
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SALARY_UPSERT",
      entityType: "Salary",
      entityId: salary.id,
      details: {
        employeeId: d.employeeId,
        month: d.month,
        year: d.year,
        netSalary: salary.netSalary.toString(),
      },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ salary });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EMPLOYEE_NOT_FOUND") {
        return NextResponse.json({ error: "Employee not found." }, { status: 404 });
      }
      if (error.message === "NET_BELOW_PAID") {
        return NextResponse.json(
          { error: "Net salary cannot be less than what was already paid." },
          { status: 400 }
        );
      }
    }
    console.error("Save salary error:", error);
    return NextResponse.json({ error: "Failed to save salary." }, { status: 500 });
  }
}
