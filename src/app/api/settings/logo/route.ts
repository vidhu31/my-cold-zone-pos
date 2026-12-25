import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { getRequestIp, requireApiUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";

const MAX_LOGO_BYTES = 500 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("logo");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Select an image file to upload." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only PNG, JPG, and WebP images are supported." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
      return NextResponse.json(
        { error: "Logo image must be under 500 KB for cloud storage." },
        { status: 400 }
      );
    }

    // Store as a base64 data URI in PostgreSQL so logos persist on serverless/cloud hosts.
    const buffer = Buffer.from(await file.arrayBuffer());
    const logoUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

    await prisma.shopSettings.upsert({
      where: { id: "default" },
      update: { logoUrl },
      create: { id: "default", logoUrl },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SETTINGS_LOGO_UPDATE",
      entityType: "ShopSettings",
      entityId: "default",
      details: { mimeType: file.type, sizeBytes: file.size },
      ipAddress: await getRequestIp(),
    });

    return NextResponse.json({ logoUrl });
  } catch (error) {
    console.error("Logo upload error:", error);
    return NextResponse.json({ error: "Failed to upload shop logo." }, { status: 500 });
  }
}
