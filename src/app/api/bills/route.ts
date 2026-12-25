import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getDayBillsReport } from "@/lib/bills-query";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const report = await getDayBillsReport(searchParams.get("date"));
  return NextResponse.json(report);
}
