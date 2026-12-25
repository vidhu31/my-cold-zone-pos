import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { attendanceSchema } from "@/lib/validations/staff";

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = attendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid attendance input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dateValue = new Date(`${d.date}T00:00:00.000Z`);

    const record = await prisma.attendance.upsert({
      where: {
        employeeId_date: {
          employeeId: d.employeeId,
          date: dateValue,
        },
      },
      update: {
        status: d.status,
        notes: d.notes || null,
      },
      create: {
        employeeId: d.employeeId,
        date: dateValue,
        status: d.status,
        notes: d.notes || null,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "ATTENDANCE_MARK",
      entityType: "Attendance",
      entityId: record.id,
      details: { employeeId: d.employeeId, date: d.date, status: d.status },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ attendance: record });
  } catch (error) {
    console.error("Attendance save error:", error);
    return NextResponse.json({ error: "Failed to mark attendance." }, { status: 500 });
  }
}
