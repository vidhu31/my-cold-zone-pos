import type { PaymentMethod } from "@prisma/client";
import type { ReceiptSaleData, ReceiptShopInfo } from "@/components/pos/receipt-print-view";
import type { LowStockItemSummary } from "@/components/shared/low-stock-banner";

const DB_NAME = "mcz-pos-offline";
const DB_VERSION = 2;
const STORE_NAME = "pendingBills";
const SNAPSHOT_STORE = "posSnapshot";

export interface OfflinePosSnapshot {
  key: "latest";
  savedAt: string;
  shop: ReceiptShopInfo & {
    defaultTaxRate: string;
    autoPrintReceipt: boolean;
  };
  categories: Array<{ id: string; name: string }>;
  products: Array<{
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
  }>;
  lowStockItems: LowStockItemSummary[];
}

export const OFFLINE_QUEUE_EVENT = "mcz-offline-queue-updated";

export interface OfflineBillEntry {
  idempotencyKey: string;
  createdAt: string;
  terminalCode: string;
  customerName: string;
  discountAmount: string;
  items: Array<{ productId: string; quantity: number }>;
  payments: Array<{ method: PaymentMethod; amount: string }>;
  previewSale: ReceiptSaleData;
  lastError?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "idempotencyKey" });
      }
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open offline database."));
  });
}

export function notifyOfflineQueueChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OFFLINE_QUEUE_EVENT));
  }
}

export async function enqueueOfflineBill(entry: OfflineBillEntry): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save offline bill."));
    });
    notifyOfflineQueueChanged();
  } finally {
    db.close();
  }
}

export async function getOfflineBills(): Promise<OfflineBillEntry[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return [];
  }
  const db = await openDb();
  try {
    return await new Promise<OfflineBillEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result as OfflineBillEntry[]) ?? [];
        list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error ?? new Error("Failed to read offline bills."));
    });
  } finally {
    db.close();
  }
}

export async function removeOfflineBill(idempotencyKey: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(idempotencyKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to remove synced bill."));
    });
    notifyOfflineQueueChanged();
  } finally {
    db.close();
  }
}

export async function updateOfflineBillError(
  idempotencyKey: string,
  lastError: string
): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(idempotencyKey);
      getReq.onsuccess = () => {
        const existing = getReq.result as OfflineBillEntry | undefined;
        if (existing) {
          store.put({ ...existing, lastError });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to update offline bill error."));
    });
    notifyOfflineQueueChanged();
  } finally {
    db.close();
  }
}

export async function savePosSnapshot(
  snapshot: Omit<OfflinePosSnapshot, "key" | "savedAt">
): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, "readwrite");
      tx.objectStore(SNAPSHOT_STORE).put({
        key: "latest",
        savedAt: new Date().toISOString(),
        ...snapshot,
      } satisfies OfflinePosSnapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to cache POS menu."));
    });
  } finally {
    db.close();
  }
}

export async function loadPosSnapshot(): Promise<OfflinePosSnapshot | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  const db = await openDb();
  try {
    return await new Promise<OfflinePosSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOT_STORE, "readonly");
      const req = tx.objectStore(SNAPSHOT_STORE).get("latest");
      req.onsuccess = () => resolve((req.result as OfflinePosSnapshot) ?? null);
      req.onerror = () => reject(req.error ?? new Error("Failed to read cached POS menu."));
    });
  } finally {
    db.close();
  }
}
