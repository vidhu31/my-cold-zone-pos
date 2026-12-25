"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PaymentMethod, PrinterConnectionType } from "@prisma/client";
import {
  Banknote,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  Printer,
  Search,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  LowStockBanner,
  type LowStockItemSummary,
} from "@/components/shared/low-stock-banner";
import { StatusBanner } from "@/components/shared/status-banner";
import {
  ReceiptPrintModal,
  type ReceiptSaleData,
  type ReceiptShopInfo,
} from "@/components/pos/receipt-print-view";
import { enqueueOfflineBill, savePosSnapshot } from "@/lib/offline-queue";
import { buildReceiptEscPos, uint8ToBase64 } from "@/lib/escpos";

export interface PosCategoryItem {
  id: string;
  name: string;
}

export interface PosProductItem {
  id: string;
  name: string;
  barcode: string | null;
  categoryId: string;
  categoryName: string;
  unitName: string;
  sellingPrice: string;
  taxRate: string | null;
  trackStock: boolean;
  stockQty: number;
}

interface CartLine {
  product: PosProductItem;
  quantity: number;
}

interface PosTerminalProps {
  shop: ReceiptShopInfo & {
    defaultTaxRate: string;
    autoPrintReceipt: boolean;
  };
  categories: PosCategoryItem[];
  products: PosProductItem[];
  lowStockItems?: LowStockItemSummary[];
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatPriceLabel(price: string): string {
  const n = Number(price);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function PosTerminal({
  shop,
  categories,
  products,
  lowStockItems = [],
}: PosTerminalProps) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    categories[0]?.id ?? "ALL"
  );
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [discountInput, setDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [cashTendered, setCashTendered] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey());
  const [receiptSale, setReceiptSale] = useState<ReceiptSaleData | null>(null);

  const sym = shop.currencySymbol;

  useEffect(() => {
    void savePosSnapshot({
      shop,
      categories,
      products,
      lowStockItems,
    }).catch(() => {
      // Ignore storage quota or private-mode IndexedDB errors.
    });
  }, [shop, categories, products, lowStockItems]);

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) {
      map.set(line.product.id, line.quantity);
    }
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    // When searching, search across ALL categories so cashier never has to switch tabs first
    if (q) {
      return products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }
    if (selectedCategory === "ALL") {
      return products;
    }
    return products.filter((p) => p.categoryId === selectedCategory);
  }, [products, selectedCategory, search]);

  const totals = useMemo(() => {
    const defaultRate = Number(shop.defaultTaxRate) || 0;
    let subtotalCents = 0;
    let taxCents = 0;
    let grossCents = 0;

    for (const line of cart) {
      const unitCents = Math.round(Number(line.product.sellingPrice) * 100);
      const lineGrossCents = unitCents * line.quantity;
      const rate = line.product.taxRate !== null ? Number(line.product.taxRate) : defaultRate;

      if (rate <= 0) {
        subtotalCents += lineGrossCents;
        grossCents += lineGrossCents;
      } else if (shop.taxInclusive) {
        const lineTaxCents = Math.round((lineGrossCents * rate) / (100 + rate));
        taxCents += lineTaxCents;
        subtotalCents += lineGrossCents - lineTaxCents;
        grossCents += lineGrossCents;
      } else {
        const lineTaxCents = Math.round((lineGrossCents * rate) / 100);
        taxCents += lineTaxCents;
        subtotalCents += lineGrossCents;
        grossCents += lineGrossCents + lineTaxCents;
      }
    }

    const discountNum = Number(discountInput);
    const discountCents =
      Number.isFinite(discountNum) && discountNum > 0 ? Math.round(discountNum * 100) : 0;
    const boundedDiscountCents = Math.min(discountCents, grossCents);
    const grandTotalCents = Math.max(0, grossCents - boundedDiscountCents);

    return {
      subtotal: (subtotalCents / 100).toFixed(2),
      tax: (taxCents / 100).toFixed(2),
      discount: (boundedDiscountCents / 100).toFixed(2),
      grandTotal: (grandTotalCents / 100).toFixed(2),
      grandTotalCents,
    };
  }, [cart, discountInput, shop.defaultTaxRate, shop.taxInclusive]);

  const cashTenderedCents =
    paymentMethod === PaymentMethod.CASH && cashTendered.trim() !== ""
      ? Number.isFinite(Number(cashTendered))
        ? Math.round(Number(cashTendered) * 100)
        : NaN
      : totals.grandTotalCents;

  const cashChangeCents = Number.isFinite(cashTenderedCents)
    ? Math.max(0, cashTenderedCents - totals.grandTotalCents)
    : 0;

  function addToCart(product: PosProductItem) {
    setBanner(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      const currentQty = existing?.quantity ?? 0;

      if (product.trackStock && currentQty + 1 > product.stockQty) {
        setBanner({
          type: "error",
          message: `Only ${product.stockQty} ${product.unitName} left for ${product.name}.`,
        });
        return prev;
      }

      if (existing) {
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, delta: number) {
    setBanner(null);
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          if (line.product.trackStock && nextQty > line.product.stockQty) {
            setBanner({
              type: "error",
              message: `Only ${line.product.stockQty} ${line.product.unitName} available.`,
            });
            return line;
          }
          return { ...line, quantity: nextQty };
        })
        .filter((l): l is CartLine => l !== null)
    );
  }

  function clearBill() {
    setCart([]);
    setCustomerName("");
    setDiscountInput("0");
    setCashTendered("");
    setBanner(null);
    setIdempotencyKey(makeIdempotencyKey());
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const code = search.trim();
    if (!code) return;
    const barcodeMatch = products.find(
      (p) => p.barcode && p.barcode.toLowerCase() === code.toLowerCase()
    );
    if (barcodeMatch) {
      e.preventDefault();
      addToCart(barcodeMatch);
      setSearch("");
    }
  }

  async function handleCheckout() {
    if (cart.length === 0 || submitting) return;
    setBanner(null);

    const paidCents =
      paymentMethod === PaymentMethod.CASH && cashTendered.trim() !== ""
        ? Number.isFinite(Number(cashTendered))
          ? Math.round(Number(cashTendered) * 100)
          : NaN
        : totals.grandTotalCents;

    if (!Number.isFinite(paidCents) || paidCents < totals.grandTotalCents) {
      setBanner({
        type: "error",
        message: "Received cash is less than the bill total.",
      });
      return;
    }

    const terminalCode = process.env.NEXT_PUBLIC_TERMINAL_CODE || "POS1";
    const paidAmountStr = (paidCents / 100).toFixed(2);
    const trimmedCustomer = customerName.trim();
    const requestItems = cart.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
    }));
    const requestPayments = [
      {
        method: paymentMethod,
        amount: paidAmountStr,
      },
    ];

    async function saveOfflineBill() {
      const createdAt = new Date().toISOString();
      const shortCode = idempotencyKey.replace(/-/g, "").slice(0, 6).toUpperCase();
      const previewSale: ReceiptSaleData = {
        invoiceNumber: `OFFLINE-${shortCode}`,
        customerName: trimmedCustomer || null,
        soldAt: createdAt,
        subtotal: totals.subtotal,
        discountAmount: totals.discount,
        taxAmount: totals.tax,
        totalAmount: totals.grandTotal,
        paidAmount: paidAmountStr,
        changeGiven: (cashChangeCents / 100).toFixed(2),
        items: cart.map((line) => ({
          id: line.product.id,
          productNameSnap: line.product.name,
          quantity: line.quantity,
          unitPrice: line.product.sellingPrice,
          lineTotal: (
            (Math.round(Number(line.product.sellingPrice) * 100) * line.quantity) /
            100
          ).toFixed(2),
        })),
        payments: [
          {
            id: `offline-pay-${shortCode}`,
            method: paymentMethod,
            amount: paidAmountStr,
          },
        ],
      };

      await enqueueOfflineBill({
        idempotencyKey,
        createdAt,
        terminalCode,
        customerName: trimmedCustomer,
        discountAmount: totals.discount,
        items: requestItems,
        payments: requestPayments,
        previewSale,
      });

      setReceiptSale(previewSale);
      clearBill();
      setBanner({
        type: "success",
        message: "No Wi-Fi — bill saved offline and will sync automatically when connected.",
      });

      if (shop.autoPrintReceipt) {
        if (shop.printerConnectionType === PrinterConnectionType.USB_RAW) {
          try {
            const bytes = buildReceiptEscPos(shop, previewSale, {
              openCashDrawer: Boolean(shop.openCashDrawer),
            });
            window.location.href = `rawbt:base64,${uint8ToBase64(bytes)}`;
          } catch {
            // Fall back to modal print button.
          }
        } else {
          setTimeout(() => {
            window.print();
          }, 180);
        }
      }
    }

    setSubmitting(true);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await saveOfflineBill();
        return;
      }

      const res = await fetch("/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          terminalCode,
          customerName: trimmedCustomer,
          discountAmount: totals.discount,
          items: requestItems,
          payments: requestPayments,
        }),
      });

      const data = (await res.json()) as { sale?: ReceiptSaleData; error?: string };
      if (!res.ok || !data.sale) {
        setBanner({ type: "error", message: data.error ?? "Failed to complete bill." });
        return;
      }

      setReceiptSale(data.sale);
      clearBill();
      router.refresh();

      if (shop.autoPrintReceipt) {
        if (shop.printerConnectionType === PrinterConnectionType.LAN_TCP) {
          void fetch("/api/print/receipt", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sale: data.sale }),
          })
            .then(async (printRes) => {
              if (!printRes.ok) {
                const printErr = (await printRes.json().catch(() => ({}))) as { error?: string };
                setBanner({
                  type: "error",
                  message:
                    printErr.error ??
                    "Bill saved, but direct thermal print failed. Tap Print in receipt preview.",
                });
              }
            })
            .catch(() => {
              setBanner({
                type: "error",
                message: "Bill saved, but could not reach LAN printer.",
              });
            });
        } else if (shop.printerConnectionType === PrinterConnectionType.USB_RAW) {
          try {
            const bytes = buildReceiptEscPos(shop, data.sale, {
              openCashDrawer: Boolean(shop.openCashDrawer),
            });
            window.location.href = `rawbt:base64,${uint8ToBase64(bytes)}`;
          } catch {
            // Fall back to modal print button.
          }
        } else {
          setTimeout(() => {
            window.print();
          }, 180);
        }
      }
    } catch {
      try {
        await saveOfflineBill();
      } catch {
        setBanner({
          type: "error",
          message: "Network error and offline storage is unavailable on this browser.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 md:h-[calc(100dvh-88px)]">
      <LowStockBanner items={lowStockItems} stockHref="/stock" />

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-12 md:gap-4">
        {/* Left: Categories + Touch-Friendly Menu Grid */}
      <section className="flex min-h-0 flex-col gap-2.5 md:col-span-7 lg:col-span-8">
        {/* Search Bar */}
        <div className="relative shrink-0">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Search any drink, shake, waffle, or scan barcode..."
            className="h-11 bg-card pl-10 pr-11 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-1.5 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Single-Row Touch-Scrollable Category Tabs */}
        <div className="thin-scrollbar flex shrink-0 gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => {
            const active = !search.trim() && selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory(cat.id);
                }}
                className={
                  active
                    ? "min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-xs active:scale-[0.98] sm:text-sm"
                    : "min-h-10 shrink-0 whitespace-nowrap rounded-lg border bg-card px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted active:scale-[0.98] sm:text-sm"
                }
              >
                {cat.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedCategory("ALL");
            }}
            className={
              !search.trim() && selectedCategory === "ALL"
                ? "min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-xs active:scale-[0.98] sm:text-sm"
                : "min-h-10 shrink-0 whitespace-nowrap rounded-lg border bg-card px-3.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted active:scale-[0.98] sm:text-sm"
            }
          >
            All ({products.length})
          </button>
        </div>

        {/* Menu Tiles inside scrollable area */}
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {products.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-card p-10 text-center">
              <p className="text-base font-medium">Your menu is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                No active menu items found in the database.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              No menu items match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((p) => {
                const outOfStock = p.trackStock && p.stockQty <= 0;
                const inCartQty = cartQtyByProductId.get(p.id) ?? 0;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(p)}
                    className={
                      inCartQty > 0
                        ? "relative flex min-h-[86px] flex-col justify-between rounded-xl border-2 border-primary bg-primary/5 p-3 text-left transition active:scale-[0.97]"
                        : "relative flex min-h-[86px] flex-col justify-between rounded-xl border bg-card p-3 text-left shadow-xs transition active:scale-[0.97] hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50"
                    }
                  >
                    {inCartQty > 0 && (
                      <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                        {inCartQty}
                      </span>
                    )}

                    <p className="line-clamp-2 pr-7 text-sm font-semibold leading-snug">
                      {p.name}
                    </p>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-base font-bold text-primary">
                        {sym}
                        {formatPriceLabel(p.sellingPrice)}
                      </span>
                      {outOfStock && (
                        <span className="text-xs font-semibold text-destructive">
                          Out
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right: Pinned Current Bill Panel (always visible without page scroll) */}
      <aside className="flex min-h-0 flex-col rounded-xl border bg-card p-3.5 shadow-xs md:col-span-5 lg:col-span-4">
        <div className="flex shrink-0 items-center justify-between border-b pb-2.5">
          <div>
            <h2 className="text-base font-bold">Current Bill</h2>
            <p className="text-[11px] text-muted-foreground">
              {cart.length === 0
                ? "Tap items on the left to add"
                : `${cart.reduce((s, l) => s + l.quantity, 0)} item(s) selected`}
            </p>
          </div>
          {cart.length > 0 && (
            <Button size="sm" variant="ghost" onClick={clearBill}>
              Clear
            </Button>
          )}
        </div>

        {banner && (
          <div className="mt-2 shrink-0">
            <StatusBanner type={banner.type} message={banner.message} />
          </div>
        )}

        {/* Scrollable Cart Lines */}
        <div className="my-2.5 min-h-[120px] flex-1 space-y-1.5 overflow-y-auto pr-1">
          {cart.length === 0 ? (
            <div className="flex h-full min-h-[120px] items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
              No items selected yet
            </div>
          ) : (
            cart.map((line) => {
              const lineTotal = (
                Number(line.product.sellingPrice) * line.quantity
              ).toFixed(2);
              return (
                <div
                  key={line.product.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-muted/25 px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold sm:text-sm">
                      {line.product.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {sym}
                      {formatPriceLabel(line.product.sellingPrice)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-10 w-10"
                      onClick={() => updateQuantity(line.product.id, -1)}
                      aria-label={`Decrease quantity of ${line.product.name}`}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-6 text-center text-sm font-bold">
                      {line.quantity}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-10 w-10"
                      onClick={() => updateQuantity(line.product.id, 1)}
                      aria-label={`Increase quantity of ${line.product.name}`}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="w-14 text-right text-sm font-bold">
                    {sym}
                    {formatPriceLabel(lineTotal)}
                  </div>

                  <button
                    type="button"
                    onClick={() => updateQuantity(line.product.id, -line.quantity)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Fixed Bottom Checkout Section */}
        <div className="shrink-0 space-y-2.5 border-t pt-2.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-muted-foreground">Customer</span>
            <Input
              type="text"
              maxLength={80}
              placeholder="Optional name"
              className="h-10 w-44 text-sm"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-muted-foreground">Discount ({sym})</span>
            <Input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              className="h-10 w-28 text-right text-sm"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg bg-muted/70 px-3 py-2.5">
            <span className="text-sm font-bold">Total Bill</span>
            <span className="text-2xl font-bold text-primary">
              {sym}
              {totals.grandTotal}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { method: PaymentMethod.CASH, label: "Cash", Icon: Banknote },
                { method: PaymentMethod.UPI, label: "UPI", Icon: Smartphone },
                { method: PaymentMethod.CARD, label: "Card", Icon: CreditCard },
              ] as const
            ).map(({ method, label, Icon }) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={
                  paymentMethod === method
                    ? "flex h-11 items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-semibold text-primary-foreground active:scale-[0.98]"
                    : "flex h-11 items-center justify-center gap-1.5 rounded-lg border bg-background text-sm font-medium hover:bg-muted active:scale-[0.98]"
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          {paymentMethod === PaymentMethod.CASH && cart.length > 0 && (
            <div className="space-y-2 rounded-lg border bg-muted/25 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Cash Received ({sym})
                </span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  placeholder={totals.grandTotal}
                  className="h-10 w-28 text-right text-sm"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 px-3 text-xs font-semibold"
                  onClick={() => setCashTendered(totals.grandTotal)}
                >
                  Exact
                </Button>
                {[50, 100, 200, 500].map((note) => (
                  <Button
                    key={note}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-3 text-xs font-semibold"
                    onClick={() => setCashTendered(String(note))}
                  >
                    {sym}
                    {note}
                  </Button>
                ))}
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Change:</span>
                <span>
                  {sym}
                  {(cashChangeCents / 100).toFixed(2)}
                </span>
              </div>
            </div>
          )}

          <Button
            type="button"
            className="h-12 w-full text-base font-bold"
            disabled={cart.length === 0 || submitting}
            onClick={handleCheckout}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Bill...
              </>
            ) : (
              <>
                <Printer className="h-4 w-4" />
                Generate Bill &amp; Print
              </>
            )}
          </Button>
        </div>
      </aside>
      </div>

      {receiptSale && (
        <ReceiptPrintModal
          shop={shop}
          sale={receiptSale}
          onClose={() => setReceiptSale(null)}
        />
      )}
    </div>
  );
}
