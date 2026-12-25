import { isKioskAutoLoginEnabled, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SidebarShell } from "@/components/layout/sidebar-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const settings = await prisma.shopSettings.findUnique({
    where: { id: "default" },
    select: { shopName: true, logoUrl: true },
  });

  return (
    <SidebarShell
      shopName={settings?.shopName ?? "My Cold Zone"}
      logoUrl={settings?.logoUrl ?? null}
      kioskAutoLogin={isKioskAutoLoginEnabled()}
      user={{ name: user.name, email: user.email, role: user.role }}
    >
      {children}
    </SidebarShell>
  );
}
