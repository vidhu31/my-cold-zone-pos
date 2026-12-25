import { NextResponse } from "next/server";
import { RoleName } from "@prisma/client";
import { requireApiUser } from "@/lib/auth";
import { getStaffOverview } from "@/lib/staff-query";

export async function GET(request: Request) {
  const auth = await requireApiUser([RoleName.ADMIN, RoleName.MANAGER]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const monthRaw = searchParams.get("month");
  const yearRaw = searchParams.get("year");

  const payload = await getStaffOverview({
    date,
    month: monthRaw ? Number(monthRaw) : null,
    year: yearRaw ? Number(yearRaw) : null,
  });

  return NextResponse.json(payload);
}
