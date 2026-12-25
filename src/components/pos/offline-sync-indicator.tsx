"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Loader2, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  OFFLINE_QUEUE_EVENT,
  getOfflineBills,
  removeOfflineBill,
  updateOfflineBillError,
  type OfflineBillEntry,
} from "@/lib/offline-queue";

/**
 * Displays live offline status and pending IndexedDB bills in the top navbar.
 * Automatically syncs queued bills back to PostgreSQL when connectivity returns.
 */
export function OfflineSyncIndicator() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState<OfflineBillEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const syncingRef = useRef(false);

  const loadPending = useCallback(async () => {
    try {
      const list = await getOfflineBills();
      setPending(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  const syncAll = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const list = await loadPending();
    if (list.length === 0) return;

    syncingRef.current = true;
    setSyncing(true);
    let syncedCount = 0;

    try {
      for (const bill of list) {
        try {
          const res = await fetch("/api/pos/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              idempotencyKey: bill.idempotencyKey,
              terminalCode: bill.terminalCode,
              customerName: bill.customerName,
              discountAmount: bill.discountAmount,
              isOfflineSync: true,
              clientSoldAt: bill.createdAt,
              items: bill.items,
              payments: bill.payments,
            }),
          });

          if (res.ok) {
            await removeOfflineBill(bill.idempotencyKey);
            syncedCount += 1;
            continue;
          }

          if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 403) {
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            await updateOfflineBillError(
              bill.idempotencyKey,
              data.error ?? "Needs review before syncing."
            );
            continue;
          }

          // Auth or server failure: stop retrying until next cycle.
          break;
        } catch {
          // Network dropped again while syncing.
          break;
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      await loadPending();
      if (syncedCount > 0) {
        router.refresh();
      }
    }
  }, [loadPending, router]);

  useEffect(() => {
    setOnline(navigator.onLine);
    void loadPending().then((list) => {
      if (navigator.onLine && list.length > 0) {
        void syncAll();
      }
    });

    function handleOnline() {
      setOnline(true);
      void syncAll();
    }

    function handleOffline() {
      setOnline(false);
    }

    function handleQueueUpdated() {
      void loadPending();
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueueUpdated);

    const interval = window.setInterval(() => {
      if (navigator.onLine) {
        void syncAll();
      }
    }, 30000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueueUpdated);
      window.clearInterval(interval);
    };
  }, [loadPending, syncAll]);

  if (online && pending.length === 0) return null;

  const hasErrors = pending.some((b) => Boolean(b.lastError));

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (pending.length > 0) {
            setModalOpen(true);
          } else {
            void syncAll();
          }
        }}
        className={
          hasErrors
            ? "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 text-xs font-semibold text-red-800"
            : !online
              ? "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
              : "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 text-xs font-semibold text-primary"
        }
        title="View or sync offline bills"
      >
        {syncing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : !online ? (
          <CloudOff className="h-4 w-4" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">
          {syncing
            ? `Syncing (${pending.length})`
            : !online
              ? pending.length > 0
                ? `Offline (${pending.length})`
                : "Offline"
              : `${pending.length} Pending`}
        </span>
      </button>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Pending Offline Bills ({pending.length})
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close offline queue"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {pending.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                All offline bills are synced.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pending.map((bill) => (
                  <div
                    key={bill.idempotencyKey}
                    className="rounded-lg border bg-muted/20 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-semibold">
                          {bill.previewSale.invoiceNumber}
                        </p>
                        <p className="text-muted-foreground">
                          {new Date(bill.createdAt).toLocaleString()} •{" "}
                          {bill.items.reduce((sum, i) => sum + i.quantity, 0)} item(s) • Total{" "}
                          {bill.previewSale.totalAmount}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 shrink-0"
                        onClick={() => void removeOfflineBill(bill.idempotencyKey)}
                        title="Discard bill from offline queue"
                        aria-label="Discard bill"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {bill.lastError && (
                      <p className="mt-1.5 rounded bg-red-50 px-2 py-1 text-red-700">
                        Sync error: {bill.lastError}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setModalOpen(false)}
              >
                Close
              </Button>
              {pending.length > 0 && (
                <Button
                  type="button"
                  className="h-11"
                  disabled={syncing || !online}
                  onClick={() => void syncAll()}
                >
                  {syncing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Sync Now
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
