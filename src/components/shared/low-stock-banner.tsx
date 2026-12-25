import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export interface LowStockItemSummary {
  id: string;
  name: string;
  unitName: string;
  stockQty: string;
}

interface LowStockBannerProps {
  items: LowStockItemSummary[];
  stockHref?: string;
}

/**
 * Displays an amber warning banner when active ingredients reach or fall below
 * their configured minimum stock level.
 */
export function LowStockBanner({ items, stockHref }: LowStockBannerProps) {
  if (items.length === 0) return null;

  return (
    <div className="flex shrink-0 items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">
            Low Stock Alert ({items.length} item{items.length > 1 ? "s" : ""})
          </p>
          <p className="mt-0.5 text-xs">
            {items.map((i) => `${i.name} (${i.stockQty} ${i.unitName})`).join(" • ")}
          </p>
        </div>
      </div>

      {stockHref && (
        <Link
          href={stockHref}
          className="shrink-0 rounded-md border border-amber-300 bg-amber-100/70 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          Open Stock
        </Link>
      )}
    </div>
  );
}
