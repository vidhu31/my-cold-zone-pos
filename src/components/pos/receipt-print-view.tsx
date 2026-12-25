"use client";

import { useState } from "react";
import { PrinterConnectionType } from "@prisma/client";
import { Loader2, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/shared/status-banner";
import { buildReceiptEscPos, uint8ToBase64 } from "@/lib/escpos";

export interface ReceiptShopInfo {
  shopName: string;
  address: string | null;
  phone: string | null;
  taxId: string | null;
  currencySymbol: string;
  taxInclusive: boolean;
  receiptFooter: string;
  printerPaperWidthMm: number;
  printerConnectionType?: PrinterConnectionType;
  printerTarget?: string | null;
  openCashDrawer?: boolean;
}

export interface ReceiptSaleData {
  invoiceNumber: string;
  customerName?: string | null;
  soldAt: string;
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  changeGiven: string;
  items: Array<{
    id: string;
    productNameSnap: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
  payments: Array<{
    id: string;
    method: string;
    amount: string;
  }>;
}

interface ReceiptPrintModalProps {
  shop: ReceiptShopInfo;
  sale: ReceiptSaleData;
  onClose: () => void;
}

export function ReceiptPrintModal({ shop, sale, onClose }: ReceiptPrintModalProps) {
  const [printing, setPrinting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const widthClass = shop.printerPaperWidthMm === 58 ? "w-[58mm]" : "w-[80mm]";
  const sym = shop.currencySymbol;
  const connType = shop.printerConnectionType ?? PrinterConnectionType.WINDOWS_SPOOLER;

  async function handleDirectPrint() {
    setStatus(null);

    if (connType === PrinterConnectionType.LAN_TCP) {
      setPrinting(true);
      try {
        const res = await fetch("/api/print/receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sale }),
        });
        const data = (await res.json().catch(() => ({}))) as { target?: string; error?: string };
        if (!res.ok) {
          setStatus({
            type: "error",
            message: data.error ?? "Direct LAN print failed. Use Browser Print as fallback.",
          });
          return;
        }
        setStatus({
          type: "success",
          message: `Receipt sent to printer (${data.target ?? "LAN"}).`,
        });
      } catch {
        setStatus({
          type: "error",
          message: "Could not reach server for LAN printing. Use Browser Print as fallback.",
        });
      } finally {
        setPrinting(false);
      }
      return;
    }

    if (connType === PrinterConnectionType.USB_RAW) {
      try {
        const bytes = buildReceiptEscPos(shop, sale, {
          openCashDrawer: Boolean(shop.openCashDrawer),
        });
        const base64 = uint8ToBase64(bytes);
        window.location.href = `rawbt:base64,${base64}`;
        setStatus({
          type: "success",
          message: "Sent to RawBT Bluetooth/USB print service.",
        });
      } catch {
        setStatus({
          type: "error",
          message: "Could not launch RawBT. Use Browser Print instead.",
        });
      }
      return;
    }

    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">
            Receipt ({shop.printerPaperWidthMm}mm) — {sale.invoiceNumber}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
            aria-label="Close receipt"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex justify-center rounded-lg border bg-muted/40 p-4">
          <div
            id="thermal-receipt-print"
            className={`${widthClass} bg-white p-3 font-mono text-[11px] leading-snug text-black shadow-xs`}
          >
            <div className="border-b border-dashed border-black pb-2 text-center">
              <div className="text-sm font-bold uppercase">{shop.shopName}</div>
              {shop.address && <div className="mt-0.5 whitespace-pre-line">{shop.address}</div>}
              {shop.phone && <div>Tel: {shop.phone}</div>}
              {shop.taxId && <div>GST/Tax: {shop.taxId}</div>}
            </div>

            <div className="border-b border-dashed border-black py-1.5 text-[10px]">
              <div className="flex justify-between">
                <span>Bill: {sale.invoiceNumber}</span>
              </div>
              {sale.customerName && (
                <div>Customer: {sale.customerName}</div>
              )}
              <div>Date: {new Date(sale.soldAt).toLocaleString()}</div>
            </div>

            <div className="border-b border-dashed border-black py-1.5">
              <div className="mb-1 flex justify-between font-bold">
                <span>Item</span>
                <span>Total</span>
              </div>
              {sale.items.map((item) => (
                <div key={item.id} className="mb-1">
                  <div className="font-medium">{item.productNameSnap}</div>
                  <div className="flex justify-between text-[10px]">
                    <span>
                      {item.quantity} x {sym}
                      {Number(item.unitPrice).toFixed(2)}
                    </span>
                    <span>
                      {sym}
                      {Number(item.lineTotal).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-0.5 border-b border-dashed border-black py-1.5">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>
                  {sym}
                  {Number(sale.subtotal).toFixed(2)}
                </span>
              </div>
              {Number(sale.taxAmount) > 0 && (
                <div className="flex justify-between">
                  <span>Tax {shop.taxInclusive ? "(Incl.)" : ""}</span>
                  <span>
                    {sym}
                    {Number(sale.taxAmount).toFixed(2)}
                  </span>
                </div>
              )}
              {Number(sale.discountAmount) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>
                    -{sym}
                    {Number(sale.discountAmount).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-0.5 text-xs font-bold">
                <span>TOTAL</span>
                <span>
                  {sym}
                  {Number(sale.totalAmount).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="space-y-0.5 border-b border-dashed border-black py-1.5 text-[10px]">
              {sale.payments.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>Paid ({p.method})</span>
                  <span>
                    {sym}
                    {Number(p.amount).toFixed(2)}
                  </span>
                </div>
              ))}
              {Number(sale.changeGiven) > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Change</span>
                  <span>
                    {sym}
                    {Number(sale.changeGiven).toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 text-center text-[10px]">{shop.receiptFooter}</div>
          </div>
        </div>

        {status && (
          <div className="mt-3">
            <StatusBanner type={status.type} message={status.message} />
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            className="h-11 flex-1"
            onClick={() => void handleDirectPrint()}
            disabled={printing}
          >
            {printing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Printer className="h-4 w-4" />
                {connType === PrinterConnectionType.LAN_TCP
                  ? "Print Direct (LAN)"
                  : connType === PrinterConnectionType.USB_RAW
                    ? "Print (RawBT)"
                    : "Print Receipt"}
              </>
            )}
          </Button>
          {connType !== PrinterConnectionType.WINDOWS_SPOOLER && (
            <Button variant="outline" className="h-11" onClick={() => window.print()}>
              Browser
            </Button>
          )}
          <Button variant="outline" className="h-11" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
