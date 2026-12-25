import { RoleName } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getShopSettings } from "@/lib/shop-settings";
import { getStaffOverview } from "@/lib/staff-query";
import { StaffManager } from "@/components/staff/staff-manager";

export default async function StaffPage() {
  await requireUser([RoleName.ADMIN, RoleName.MANAGER]);

  const [settings, overview] = await Promise.all([
    getShopSettings(),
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
