"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RoleName } from "@prisma/client";
import {
  Boxes,
  ClipboardList,
  Coffee,
  LogOut,
  Receipt,
  Settings,
  Store,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TabletControls } from "@/components/pwa/tablet-controls";
import { OfflineSyncIndicator } from "@/components/pos/offline-sync-indicator";

interface NavItem {
  label: string;
  href: string;
  icon: "pos" | "stock" | "bills" | "menu" | "staff" | "settings";
  allowedRoles?: RoleName[];
}

const NAV_ITEMS: NavItem[] = [
  { label: "POS", href: "/", icon: "pos" },
  { label: "Stock", href: "/stock", icon: "stock" },
  { label: "Bills", href: "/bills", icon: "bills" },
  {
    label: "Menu",
    href: "/menu",
    icon: "menu",
    allowedRoles: [RoleName.ADMIN, RoleName.MANAGER],
  },
  {
    label: "Staff",
    href: "/staff",
    icon: "staff",
    allowedRoles: [RoleName.ADMIN, RoleName.MANAGER],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "settings",
    allowedRoles: [RoleName.ADMIN, RoleName.MANAGER],
  },
];

function NavIcon({ icon }: { icon: NavItem["icon"] }) {
  switch (icon) {
    case "pos":
      return <Coffee className="h-4 w-4" />;
    case "stock":
      return <Boxes className="h-4 w-4" />;
    case "bills":
      return <Receipt className="h-4 w-4" />;
    case "menu":
      return <ClipboardList className="h-4 w-4" />;
    case "staff":
      return <Users className="h-4 w-4" />;
    case "settings":
      return <Settings className="h-4 w-4" />;
  }
}

interface SidebarShellProps {
  shopName: string;
  logoUrl: string | null;
  kioskAutoLogin: boolean;
  user: {
    name: string;
    email: string;
    role: RoleName;
  };
  children: React.ReactNode;
}

export function SidebarShell({
  shopName,
  logoUrl,
  kioskAutoLogin,
  user,
  children,
}: SidebarShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/20">
      {/* Tablet-first Top Navbar */}
      <header className="sticky top-0 z-40 border-b bg-card pt-[env(safe-area-inset-top)] shadow-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 md:flex-nowrap md:gap-3 md:px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt={shopName} className="h-full w-full object-cover" />
              ) : (
                <Store className="h-5 w-5" />
              )}
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold">{shopName}</p>
              <p className="text-[11px] text-muted-foreground">Tablet POS</p>
            </div>
          </Link>

          <nav className="order-3 flex w-full items-center gap-1.5 overflow-x-auto pb-0.5 md:order-2 md:w-auto md:flex-1 md:justify-center md:pb-0">
            {NAV_ITEMS.filter(
              (item) => !item.allowedRoles || item.allowedRoles.includes(user.role)
            ).map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors active:scale-[0.98]",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <NavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
            <OfflineSyncIndicator />
            <TabletControls />
            {!kioskAutoLogin && (
              <>
                <span className="hidden text-xs text-muted-foreground lg:inline">
                  {user.name}
                </span>
                <Button
                  variant="outline"
                  className="h-10 px-3"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {loggingOut ? "..." : "Sign Out"}
                  </span>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 p-2.5 md:p-3.5">
        {children}
      </main>
    </div>
  );
}
