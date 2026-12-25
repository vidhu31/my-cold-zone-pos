import { NextResponse } from "next/server";
import { destroyCurrentSession, getCurrentUser, getRequestIp } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  try {
    const user = await getCurrentUser();
    await destroyCurrentSession();

    if (user) {
      await recordAuditLog({
        userId: user.id,
        action: "USER_LOGOUT",
        entityType: "User",
        entityId: user.id,
        ipAddress: await getRequestIp(),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "Failed to log out." }, { status: 500 });
  }
}
