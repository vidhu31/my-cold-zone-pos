import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { employeeSchema } from "@/lib/validations/staff";

export async function GET() {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const employees = await prisma.employee.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({ employees });
}

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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
    const employee = await prisma.employee.create({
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
      action: "EMPLOYEE_CREATE",
      entityType: "Employee",
      entityId: employee.id,
      details: { name: employee.name, designation: employee.designation },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ employee }, { status: 201 });
  } catch (error) {
    console.error("Create employee error:", error);
    return NextResponse.json({ error: "Failed to add staff member." }, { status: 500 });
  }
}
