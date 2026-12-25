"use client";

import { useRef, useState } from "react";
import { SaleStatus } from "@prisma/client";
import { Banknote, Calendar, CreditCard, Printer, Receipt, Smartphone, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBanner } from "@/components/shared/status-banner";
import {
  ReceiptPrintModal,
  type ReceiptSaleData,
  type ReceiptShopInfo,
} from "@/components/pos/receipt-print-view";

export interface BillRecord extends ReceiptSaleData {
  id: string;
  status: SaleStatus;
  voidReason: string | null;
}

export interface DaySummary {
  paidCount: number;
  totalSales: string;
  cashTotal: string;
  upiTotal: string;
  cardTotal: string;
}

interface BillHistoryProps {
  shop: ReceiptShopInfo;
  initialDate: string;
  initialSummary: DaySummary;
  initialSales: BillRecord[];
}

export function BillHistory({
  shop,
  initialDate,
  initialSummary,
  initialSales,
}: BillHistoryProps) {
  const reqIdRef = useRef(0);
  const [date, setDate] = useState(initialDate);
  const [summary, setSummary] = useState<DaySummary>(initialSummary);
  const [sales, setSales] = useState<BillRecord[]>(initialSales);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [reprintSale, setReprintSale] = useState<BillRecord | null>(null);

  const [voidTarget, setVoidTarget] = useState<BillRecord | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  const sym = shop.currencySymbol;

  async function loadDate(nextDate: string) {
    const reqId = ++reqIdRef.current;
    setDate(nextDate);
    setLoading(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/bills?date=${encodeURIComponent(nextDate)}`);
      const data = (await res.json()) as {
        summary?: DaySummary;
        sales?: BillRecord[];
        error?: string;
      };
      if (reqId !== reqIdRef.current) return;
      if (!res.ok || !data.summary || !data.sales) {
        setBanner({ type: "error", message: data.error ?? "Failed to load bills." });
        return;
      }
      setSummary(data.summary);
      setSales(data.sales);
    } catch {
      if (reqId !== reqIdRef.current) return;
      setBanner({ type: "error", message: "Network error while loading bills. Check Wi-Fi and try again." });
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }

  async function handleVoidSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!voidTarget) return;
    setVoiding(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/bills/${voidTarget.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Could not void bill." });
        return;
      }
      const cancelledInvoice = voidTarget.invoiceNumber;
      setVoidTarget(null);
      setVoidReason("");
      await loadDate(date);
      setBanner({
        type: "success",
        message: `Bill ${cancelledInvoice} cancelled and tracked stock restored.`,
      });
    } catch {
      setBanner({ type: "error", message: "Network error while cancelling bill. Check Wi-Fi and try again." });
    } finally {
      setVoiding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bill History &amp; Day Totals</h1>
          <p className="text-sm text-muted-foreground">
            Check all-day sales totals, reprint bills, or cancel incorrect bills.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Input
            type="date"
            className="h-11 w-44"
            value={date}
            onChange={(e) => loadDate(e.target.value)}
          />
        </div>
      </div>

      {banner && <StatusBanner type={banner.type} message={banner.message} />}

      {/* All-Day Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>All-Day Total Sales</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl text-primary">
              <span>
                {sym}
                {summary.totalSales}
              </span>
              <Receipt className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary.paidCount} paid bill{summary.paidCount === 1 ? "" : "s"} on {date}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cash Collected</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>
                {sym}
                {summary.cashTotal}
              </span>
              <Banknote className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Net cash in drawer</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>UPI Total</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>
                {sym}
                {summary.upiTotal}
              </span>
              <Smartphone className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Digital UPI payments</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Card Total</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>
                {sym}
                {summary.cardTotal}
              </span>
              <CreditCard className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Card machine payments</CardContent>
        </Card>
      </div>

      {/* Bills Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Bills on {date} {loading ? "(Loading...)" : `(${sales.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No bills generated on {date}.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill #</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {sale.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(sale.soldAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                    <TableCell className="text-xs">
                      {sale.customerName ? (
                        <span className="font-medium">{sale.customerName}</span>
                      ) : (
                        <span className="text-muted-foreground">Walk-in</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs text-xs">
                      {sale.items
                        .map((i) => `${i.productNameSnap} ×${i.quantity}`)
                        .join(", ")}
                    </TableCell>
                    <TableCell className="text-xs">
                      {sale.payments.map((p) => p.method).join(" + ")}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {sym}
                      {Number(sale.totalAmount).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      {sale.status === SaleStatus.PAID ? (
                        <Badge variant="success">PAID</Badge>
                      ) : (
                        <Badge variant="destructive" title={sale.voidReason ?? ""}>
                          {sale.status}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-10 px-3"
                          onClick={() => setReprintSale(sale)}
                        >
                          <Printer className="h-4 w-4" />
                          Reprint
                        </Button>
                        {sale.status === SaleStatus.PAID && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-10 px-3"
                            onClick={() => {
                              setVoidTarget(sale);
                              setVoidReason("");
                            }}
                          >
                            <XCircle className="h-4 w-4 text-destructive" />
                            Cancel
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {reprintSale && (
        <ReceiptPrintModal
          shop={shop}
          sale={reprintSale}
          onClose={() => setReprintSale(null)}
        />
      )}

      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold">
              Cancel Bill {voidTarget.invoiceNumber}?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This will mark the bill as VOIDED and restore tracked stock quantities.
            </p>
            <form onSubmit={handleVoidSubmit} className="mt-4 space-y-4">
              <Input
                placeholder="Reason (e.g. Wrong drink selected)"
                className="h-11"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                required
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setVoidTarget(null)}
                >
                  Keep Bill
                </Button>
                <Button type="submit" variant="destructive" className="h-11" disabled={voiding}>
                  {voiding ? "Cancelling..." : "Confirm Cancel Bill"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
