import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { employeeSchema } from "@/lib/validations/staff";

export async function PUT(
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
    const parsed = employeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid staff details." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const employee = await prisma.employee.update({
      where: { id },
      data: {
        name: d.name,
        phone: d.phone,
        email: d.email || null,
        address: d.address || null,
        designation: d.designation,
        joiningDate: new Date(d.joiningDate),
        baseSalary: d.baseSalary,
        isActive: d.isActive,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "EMPLOYEE_UPDATE",
      entityType: "Employee",
      entityId: employee.id,
      details: { name: employee.name, isActive: employee.isActive },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ employee });
  } catch (error) {
    console.error("Update employee error:", error);
    return NextResponse.json({ error: "Failed to update staff member." }, { status: 500 });
  }
}
