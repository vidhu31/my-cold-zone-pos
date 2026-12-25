import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getRequestIp,
  hashPassword,
  requireApiUser,
  revokeOtherUserSessions,
  verifyPassword,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(100),
});

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password input." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    await revokeOtherUserSessions(user.id);

    await recordAuditLog({
      userId: user.id,
      action: "PASSWORD_CHANGE",
      entityType: "User",
      entityId: user.id,
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Password change error:", error);
    return NextResponse.json({ error: "Failed to update password." }, { status: 500 });
  }
}
