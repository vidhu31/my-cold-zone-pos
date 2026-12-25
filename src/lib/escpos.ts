export interface EscPosShopInfo {
  shopName: string;
  address?: string | null;
  phone?: string | null;
  taxId?: string | null;
  currencySymbol: string;
  taxInclusive: boolean;
  receiptFooter: string;
  printerPaperWidthMm: number;
}

export interface EscPosSaleData {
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
    productNameSnap: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
  payments: Array<{
    method: string;
    amount: string;
  }>;
}

const encoder = new TextEncoder();

/**
 * Replaces Unicode symbols like ₹ with printer-safe ASCII so standard ESC/POS
 * code pages print clean amounts without garbled characters.
 */
function toPrinterText(value: string): string {
  return value
    .replace(/₹/g, "Rs.")
    .replace(/€|£/g, (m) => (m === "€" ? "EUR " : "GBP "))
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, " ");
}

function twoCol(left: string, right: string, width: number): string {
  const l = toPrinterText(left);
  const r = toPrinterText(right);
  const gap = width - l.length - r.length;
  if (gap >= 1) {
    return l + " ".repeat(gap) + r;
  }
  const maxLeft = Math.max(1, width - r.length - 1);
  return l.slice(0, maxLeft) + " " + r;
}

function wrapText(text: string, width: number): string[] {
  const clean = toPrinterText(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word.slice(0, width);
    } else if (line.length + 1 + word.length <= width) {
      line += " " + word;
    } else {
      lines.push(line);
      line = word.slice(0, width);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Encodes a complete thermal receipt into raw ESC/POS bytes suitable for
 * 58mm (32 cols) and 80mm (48 cols) LAN, USB, and Bluetooth printers.
 */
export function buildReceiptEscPos(
  shop: EscPosShopInfo,
  sale: EscPosSaleData,
  options?: { openCashDrawer?: boolean }
): Uint8Array {
  const width = shop.printerPaperWidthMm === 58 ? 32 : 48;
  const divider = "-".repeat(width);
  const sym = toPrinterText(shop.currencySymbol);
  const chunks: number[] = [];

  const pushBytes = (...bytes: number[]) => chunks.push(...bytes);
  const pushLine = (text = "") => {
    const encoded = encoder.encode(toPrinterText(text) + "\n");
    for (const b of encoded) chunks.push(b);
  };

  // Initialize printer
  pushBytes(0x1b, 0x40);

  // Header (centered)
  pushBytes(0x1b, 0x61, 0x01); // align center
  pushBytes(0x1b, 0x45, 0x01); // bold on
  pushBytes(0x1d, 0x21, 0x11); // double width & height
  pushLine(shop.shopName.toUpperCase());
  pushBytes(0x1d, 0x21, 0x00); // normal size
  pushBytes(0x1b, 0x45, 0x00); // bold off

  if (shop.address) {
    for (const rawLine of shop.address.split(/\r?\n/)) {
      for (const wrapped of wrapText(rawLine, width)) {
        pushLine(wrapped);
      }
    }
  }
  if (shop.phone) pushLine(`Tel: ${shop.phone}`);
  if (shop.taxId) pushLine(`GST/Tax: ${shop.taxId}`);

  // Left align body
  pushBytes(0x1b, 0x61, 0x00);
  pushLine(divider);
  pushLine(`Bill: ${sale.invoiceNumber}`);
  if (sale.customerName) {
    pushLine(`Customer: ${sale.customerName}`);
  }
  pushLine(`Date: ${new Date(sale.soldAt).toLocaleString()}`);
  pushLine(divider);

  // Items
  pushBytes(0x1b, 0x45, 0x01);
  pushLine(twoCol("Item", "Total", width));
  pushBytes(0x1b, 0x45, 0x00);

  for (const item of sale.items) {
    for (const wrapped of wrapText(item.productNameSnap, width)) {
      pushLine(wrapped);
    }
    const qtyPrice = `${item.quantity} x ${sym}${Number(item.unitPrice).toFixed(2)}`;
    const lineTotal = `${sym}${Number(item.lineTotal).toFixed(2)}`;
    pushLine(twoCol(qtyPrice, lineTotal, width));
  }

  pushLine(divider);

  // Totals
  pushLine(twoCol("Subtotal", `${sym}${Number(sale.subtotal).toFixed(2)}`, width));
  if (Number(sale.taxAmount) > 0) {
    pushLine(
      twoCol(
        shop.taxInclusive ? "Tax (Incl.)" : "Tax",
        `${sym}${Number(sale.taxAmount).toFixed(2)}`,
        width
      )
    );
  }
  if (Number(sale.discountAmount) > 0) {
    pushLine(twoCol("Discount", `-${sym}${Number(sale.discountAmount).toFixed(2)}`, width));
  }

  pushBytes(0x1b, 0x45, 0x01);
  pushBytes(0x1d, 0x21, 0x01); // double height
  pushLine(twoCol("TOTAL", `${sym}${Number(sale.totalAmount).toFixed(2)}`, width));
  pushBytes(0x1d, 0x21, 0x00);
  pushBytes(0x1b, 0x45, 0x00);

  pushLine(divider);

  // Payments
  for (const p of sale.payments) {
    pushLine(twoCol(`Paid (${p.method})`, `${sym}${Number(p.amount).toFixed(2)}`, width));
  }
  if (Number(sale.changeGiven) > 0) {
    pushBytes(0x1b, 0x45, 0x01);
    pushLine(twoCol("Change", `${sym}${Number(sale.changeGiven).toFixed(2)}`, width));
    pushBytes(0x1b, 0x45, 0x00);
  }

  pushLine(divider);

  // Footer centered
  pushBytes(0x1b, 0x61, 0x01);
  for (const wrapped of wrapText(shop.receiptFooter, width)) {
    pushLine(wrapped);
  }
  pushLine();
  pushLine();
  pushLine();

  // Partial cut
  pushBytes(0x1d, 0x56, 0x42, 0x03);

  // Optional RJ11 cash drawer kick pulse (pin 2)
  if (options?.openCashDrawer) {
    pushBytes(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }

  return new Uint8Array(chunks);
}

/** Browser- and Node-safe base64 encoder for ESC/POS byte buffers. */
export function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
