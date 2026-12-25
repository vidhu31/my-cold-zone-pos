import { isKioskAutoLoginEnabled, requireUser } from "@/lib/auth";
import { getShopSettings } from "@/lib/shop-settings";
import { SidebarShell } from "@/components/layout/sidebar-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, settings] = await Promise.all([requireUser(), getShopSettings()]);

  return (
    <SidebarShell
      shopName={settings.shopName ?? "My Cold Zone"}
      logoUrl={settings.logoUrl ?? null}
      kioskAutoLogin={isKioskAutoLoginEnabled()}
      user={{ name: user.name, email: user.email, role: user.role }}
    >
      {children}
    </SidebarShell>
  );
}
