import { NextResponse } from "next/server";
import { RoleName, SalaryStatus } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { toMoney } from "@/lib/money";
import { salaryPaymentSchema } from "@/lib/validations/staff";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = salaryPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid salary payment." },
        { status: 400 }
      );
    }

    const payAmount = toMoney(parsed.data.amount);

    const updated = await prisma.$transaction(async (tx) => {
      const salary = await tx.salary.findUnique({ where: { id } });
      if (!salary) {
        throw new Error("NOT_FOUND");
      }

      const remaining = toMoney(salary.netSalary.sub(salary.paidAmount));
      if (payAmount.gt(remaining)) {
        throw new Error(`OVERPAID:${remaining.toFixed(2)}`);
      }

      await tx.salaryPayment.create({
        data: {
          salaryId: id,
          amount: payAmount,
          method: parsed.data.method,
          reference: parsed.data.reference || null,
          notes: parsed.data.notes || null,
        },
      });

      const nextPaid = toMoney(salary.paidAmount.add(payAmount));
      const nextStatus = nextPaid.gte(salary.netSalary)
        ? SalaryStatus.PAID
        : SalaryStatus.PARTIAL;

      return tx.salary.update({
        where: { id },
        data: {
          paidAmount: nextPaid,
          status: nextStatus,
        },
      });
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SALARY_PAY",
      entityType: "Salary",
      entityId: id,
      details: {
        amount: payAmount.toString(),
        method: parsed.data.method,
        status: updated.status,
      },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ salary: updated });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Salary record not found." }, { status: 404 });
      }
      if (error.message.startsWith("OVERPAID:")) {
        const [, remaining] = error.message.split(":");
        return NextResponse.json(
          { error: `Cannot pay more than remaining balance (${remaining}).` },
          { status: 400 }
        );
      }
    }
    console.error("Salary payment error:", error);
    return NextResponse.json({ error: "Failed to record salary payment." }, { status: 500 });
  }
}
