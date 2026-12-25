import { RoleName } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStaffOverview } from "@/lib/staff-query";
import { StaffManager } from "@/components/staff/staff-manager";

export default async function StaffPage() {
  await requireUser([RoleName.ADMIN, RoleName.MANAGER]);

  const [settings, overview] = await Promise.all([
    prisma.shopSettings.findUnique({
      where: { id: "default" },
      select: { shopName: true, currencySymbol: true },
    }),
    getStaffOverview(),
  ]);

  return (
    <StaffManager
      shopName={settings?.shopName ?? "My Cold Zone"}
      currencySymbol={settings?.currencySymbol ?? "₹"}
      initial={overview}
    />
  );
}
