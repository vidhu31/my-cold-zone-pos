import net from "node:net";
import { NextResponse } from "next/server";
import { PrinterConnectionType } from "@prisma/client";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildReceiptEscPos } from "@/lib/escpos";

const printRequestSchema = z.object({
  testMode: z.boolean().optional(),
  sale: z
    .object({
      invoiceNumber: z.string(),
      customerName: z.string().nullable().optional(),
      soldAt: z.string(),
      subtotal: z.string(),
      discountAmount: z.string(),
      taxAmount: z.string(),
      totalAmount: z.string(),
      paidAmount: z.string(),
      changeGiven: z.string(),
      items: z.array(
        z.object({
          productNameSnap: z.string(),
          quantity: z.number(),
          unitPrice: z.string(),
          lineTotal: z.string(),
        })
      ),
      payments: z.array(
        z.object({
          method: z.string(),
          amount: z.string(),
        })
      ),
    })
    .optional(),
});

function parsePrinterTarget(rawTarget: string): { host: string; port: number } | null {
  const target = rawTarget.trim();
  if (!target) return null;

  // Support "192.168.1.50:9100" or "192.168.1.50" (defaults to 9100)
  const parts = target.split(":");
  if (parts.length > 2) return null;

  const host = parts[0]?.trim() ?? "";
  const portStr = parts[1]?.trim() ?? "9100";
  const port = Number(portStr);

  if (!host || !/^[A-Za-z0-9.-]+$/.test(host)) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;

  return { host, port };
}

function sendTcpBytes(host: string, port: number, payload: Uint8Array): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve();
    };

    socket.setTimeout(5000);

    socket.on("timeout", () => finish(new Error("PRINTER_TIMEOUT")));
    socket.on("error", (err) => finish(err));

    socket.connect(port, host, () => {
      socket.write(Buffer.from(payload), (writeErr) => {
        if (writeErr) {
          finish(writeErr);
          return;
        }
        socket.end(() => finish());
      });
    });
  });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = printRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid print request payload." },
        { status: 400 }
      );
    }

    const settings = await prisma.shopSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });

    if (settings.printerConnectionType !== PrinterConnectionType.LAN_TCP) {
      return NextResponse.json(
        {
          error:
            "Direct TCP printing is only enabled when Printer Connection Type is set to Wi-Fi / LAN (TCP) in Settings.",
        },
        { status: 400 }
      );
    }

    const endpoint = parsePrinterTarget(settings.printerTarget ?? "");
    if (!endpoint) {
      return NextResponse.json(
        {
          error:
            "Set a valid printer IP address (e.g. 192.168.1.50:9100) in Settings first.",
        },
        { status: 400 }
      );
    }

    const salePayload = parsed.data.testMode || !parsed.data.sale
      ? {
          invoiceNumber: "TEST-PRINT",
          customerName: "Printer Check",
          soldAt: new Date().toISOString(),
          subtotal: "50.00",
          discountAmount: "0.00",
          taxAmount: "0.00",
          totalAmount: "50.00",
          paidAmount: "50.00",
          changeGiven: "0.00",
          items: [
            {
              productNameSnap: "Sample Mint Mojito",
              quantity: 1,
              unitPrice: "50.00",
              lineTotal: "50.00",
            },
          ],
          payments: [{ method: "CASH", amount: "50.00" }],
        }
      : parsed.data.sale;

    const bytes = buildReceiptEscPos(
      {
        shopName: settings.shopName,
        address: settings.address,
        phone: settings.phone,
        taxId: settings.taxId,
        currencySymbol: settings.currencySymbol,
        taxInclusive: settings.taxInclusive,
        receiptFooter: settings.receiptFooter,
        printerPaperWidthMm: settings.printerPaperWidthMm,
      },
      salePayload,
      {
        openCashDrawer: !parsed.data.testMode && settings.openCashDrawer,
      }
    );

    await sendTcpBytes(endpoint.host, endpoint.port, bytes);

    return NextResponse.json({
      ok: true,
      target: `${endpoint.host}:${endpoint.port}`,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PRINTER_TIMEOUT") {
      return NextResponse.json(
        { error: "Printer did not respond within 5 seconds. Check power and Wi-Fi IP." },
        { status: 504 }
      );
    }
    console.error("Direct thermal print error:", error);
    return NextResponse.json(
      { error: "Could not reach thermal printer. Check printer IP, port 9100, and Wi-Fi." },
      { status: 502 }
    );
  }
}
