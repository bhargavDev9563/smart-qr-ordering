"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  Clock,
  Flame,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
// import { ConnectionPill } from "@/components/shared/connection-pill";
import {
  fetchOrders,
  subscribeToRestaurantEvents,
  updateOrderStatus,
} from "@/lib/api";
import { playNewOrderChime, unlockAudio } from "@/lib/sound";
import {
  cn,
  elapsedMinutes,
  formatElapsed,
  formatTime,
  shortOrderId,
} from "@/lib/utils";
import type { Order, OrderStatus } from "@/types/database";

export function KitchenBoard({ embedded = false }: { embedded?: boolean }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [flashingIds, setFlashingIds] = useState<Set<string>>(new Set);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const knownNewIdsRef = useRef<Set<string>>(new Set<string>());
  const initializedRef = useRef(false);

  const loadOrders = useCallback(async () => {
    try {
      const data = await fetchOrders();
      const active = data.filter((o: any) =>
        ["new", "preparing", "ready"].includes(o.status)
      );

      // Detect newly arrived orders to flash + chime
      const currentNewIds = new Set(
        active.filter((o: any) => o.status === "new").map((o: any) => o.id)
      );

      if (initializedRef.current) {
        const freshArrivals: string[] = [];
        currentNewIds.forEach((id: string) => {
          if (!knownNewIdsRef.current.has(id)) {
            freshArrivals.push(id);
          }
        });

        if (freshArrivals.length > 0) {
          if (soundEnabled) playNewOrderChime();
          toast.error(
            `NEW ORDER! ${freshArrivals.length} new ticket${freshArrivals.length > 1 ? "s" : ""} received`,
            { duration: 5000 }
          );
          setFlashingIds((prev) => {
            const next = new Set(prev);
            freshArrivals.forEach((id) => next.add(id));
            return next;
          });
          setTimeout(() => {
            setFlashingIds((prev) => {
              const next = new Set(prev);
              freshArrivals.forEach((id) => next.delete(id));
              return next;
            });
          }, 5000);
        }
      }

      knownNewIdsRef.current = currentNewIds;
      initializedRef.current = true;
      setOrders(active);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [soundEnabled]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Real-time auto-refresh without manual reload
  useEffect(() => {
    return subscribeToRestaurantEvents({
      onOrdersChange: () => {
        void loadOrders();
      },
    });
  }, [loadOrders]);

  // Live 1-second timer tick (client-only to avoid SSR hydration mismatch)
  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const newOrders = useMemo(() => orders
        .filter((o) => o.status === "new")
        .sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        ),
    [orders]
  );

  const preparingOrders = useMemo(() => orders
        .filter((o) => o.status === "preparing")
        .sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        ),
    [orders]
  );

  const readyOrders = useMemo(() => orders
        .filter((o) => o.status === "ready")
        .sort(
          (a, b) =>
            new Date(b.ready_at || b.created_at).getTime() -
            new Date(a.ready_at || a.created_at).getTime()
        ),
    [orders]
  );

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    try {
      await updateOrderStatus(orderId, nextStatus);
      await loadOrders;
      toast.success(
        nextStatus === "preparing"
          ? "Moved to Preparing"
          : "Order marked Ready!"
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to update order status");
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
      setIsFullscreen(false);
    }
  }

  function handleToggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      unlockAudio();
      playNewOrderChime();
      toast.success("Kitchen sound alert enabled");
    }
  }

  return (
    <div className={cn("flex flex-col bg-[#070709] text-white", embedded ? "min-h-[calc(100vh-140px)] rounded-2xl border border-border overflow-hidden" : "min-h-screen")}>
      {/* Top TV Header */}
      <header className={cn("z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#0C0C10]/95 px-5 py-3.5 backdrop-blur", !embedded && "sticky top-0")}>
        <div className="flex items-center gap-3">
          {!embedded && (
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-zinc-400 hover:text-white"
              title="Back to Hub"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          )}
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-saffron to-red-600 shadow-lg shadow-saffron/20">
            <ChefHat className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight md:text-xl">
              Kitchen Display System{" "}
              <span className="text-sm font-medium text-saffron">
                
              </span>
            </h1>
            <p className="text-xs text-zinc-400">
              Smart Order Restaurant  Vadodara  Live TV Auto-Refresh
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-border bg-surface px-3.5 py-2 font-mono text-sm font-bold text-zinc-200 tabular-nums">
            {nowMs
              ? new Date(nowMs).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: true,
                })
              : "--:--:--"}
          </div>
          {/* <ConnectionPill /> */}
          <Button
            variant={soundEnabled ? "secondary" : "destructive"}
            size="sm"
            onClick={handleToggleSound}
            className="h-9"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-emerald-400" />
                Sound On
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4" />
                Muted
              </>
            )}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen TV Mode"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </header>

      {/* 3-Column Full-Screen KDS Grid */}
      <main className="grid flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-3">
        {/* Column 1: NEW ORDERS (Red) */}
        <section className="flex flex-col rounded-2xl border border-red-500/35 bg-red-950/10">
          <div className="flex items-center justify-between border-b border-red-500/30 bg-red-500/15 px-4 py-3 rounded-t-2xl">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-500 animate-pulse" />
              <h2 className="text-base font-extrabold uppercase tracking-wider text-red-400">
                New Orders
              </h2>
            </div>
            <span className="rounded-lg bg-red-500 px-2.5 py-0.5 text-sm font-black text-white">
              {newOrders.length}
            </span>
          </div>

          <div className="flex-1 space-y-3 p-3 overflow-y-auto">
            {loading ? (
              <div className="h-40 animate-pulse rounded-2xl bg-surface" />
            ) : newOrders.length === 0 ? (
              <div className="py-16 text-center text-sm text-zinc-500">
                No new orders waiting
              </div>
            ) : (
              newOrders.map((order) => (
                <KitchenCard
                  key={order.id}
                  order={order}
                  nowMs={nowMs ?? Date.now()}
                  accent="red"
                  isFlashing={flashingIds.has(order.id)}
                  actionLabel="Start Preparing"
                  onAction={() => handleStatusChange(order.id, "preparing")}
                />
              ))
            )}
          </div>
        </section>

        {/* Column 2: PREPARING (Yellow) */}
        <section className="flex flex-col rounded-2xl border border-amber-500/35 bg-amber-950/10">
          <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/15 px-4 py-3 rounded-t-2xl">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-extrabold uppercase tracking-wider text-amber-400">
                Preparing
              </h2>
            </div>
            <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-sm font-black text-zinc-950">
              {preparingOrders.length}
            </span>
          </div>

          <div className="flex-1 space-y-3 p-3 overflow-y-auto">
            {preparingOrders.length === 0 ? (
              <div className="py-16 text-center text-sm text-zinc-500">
                Nothing cooking right now
              </div>
            ) : (
              preparingOrders.map((order) => (
                <KitchenCard
                  key={order.id}
                  order={order}
                  nowMs={nowMs ?? Date.now()}
                  accent="yellow"
                  actionLabel="Mark Ready"
                  onAction={() => handleStatusChange(order.id, "ready")}
                />
              ))
            )}
          </div>
        </section>

        {/* Column 3: READY (Green) */}
        <section className="flex flex-col rounded-2xl border border-emerald-500/35 bg-emerald-950/10">
          <div className="flex items-center justify-between border-b border-emerald-500/30 bg-emerald-500/15 px-4 py-3 rounded-t-2xl">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-extrabold uppercase tracking-wider text-emerald-400">
                Ready for Pickup
              </h2>
            </div>
            <span className="rounded-lg bg-emerald-500 px-2.5 py-0.5 text-sm font-black text-zinc-950">
              {readyOrders.length}
            </span>
          </div>

          <div className="flex-1 space-y-3 p-3 overflow-y-auto">
            {readyOrders.length === 0 ? (
              <div className="py-16 text-center text-sm text-zinc-500">
                No orders waiting for waiter
              </div>
            ) : (
              readyOrders.map((order) => (
                <KitchenCard
                  key={order.id}
                  order={order}
                  nowMs={nowMs ?? Date.now()}
                  accent="green"
                  actionLabel="Mark Served"
                  onAction={() => handleStatusChange(order.id, "served")}
                />
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function KitchenCard({
  order,
  nowMs,
  accent,
  isFlashing,
  actionLabel,
  onAction,
}: {
  order: Order;
  nowMs: number;
  accent: "red" | "yellow" | "green";
  isFlashing?: boolean;
  actionLabel: string;
  onAction: () => void;
}) {
  const mins = elapsedMinutes(order.created_at, nowMs);
  const delayed = accent !== "green" && mins >= 15;

  const borderClass =
    accent === "red"
      ? "border-red-500/60"
      : accent === "yellow"
        ? "border-amber-500/60"
        : "border-emerald-500/60";

  const buttonVariant =
    accent === "red"
      ? "warning"
      : accent === "yellow"
        ? "success"
        : "secondary";

  return (
    <div
      className={cn(
        "rounded-2xl border-2 bg-surface p-4 shadow-lg transition",
        borderClass,
        isFlashing && "animate-flash-border"
      )}
    >
      {/* Top Row: Table No + Timer */}
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-3xl font-black tracking-tight text-white">
              T-{order.table_number ?? "?"}
            </span>
            <span className="rounded-lg bg-surface-elevated px-2 py-0.5 text-xs font-bold text-zinc-300">
              {shortOrderId(order.id)}
            </span>
          </div>
          <div className="mt-1 text-xs text-zinc-400">
            Ordered at {formatTime(order.created_at)}
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-black",
            delayed
              ? "bg-red-500 text-white animate-pulse"
              : accent === "red"
                ? "bg-red-500/20 text-red-300"
                : accent === "yellow"
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-emerald-500/20 text-emerald-300"
          )}
        >
          {delayed ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <Clock className="h-4 w-4" />
          )}
          {formatElapsed(order.created_at, nowMs)}
        </div>
      </div>

      {/* Items List */}
      <ul className="my-3.5 space-y-2.5">
        {(order.order_items || []).map((item) => (
          <li key={item.id} className="rounded-xl bg-surface-elevated px-3 py-2">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex h-7 min-w-[30px] shrink-0 items-center justify-center rounded-lg bg-saffron/20 text-base font-black text-saffron">
                {item.qty}-
              </span>
              <span className="text-base font-bold leading-snug text-white">
                {item.item_name}
              </span>
            </div>
            {item.note && (
              <div className="mt-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200">
                Note: {item.note}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Action Button */}
      <Button
        size="lg"
        variant={buttonVariant}
        onClick={onAction}
        className="w-full text-sm font-extrabold"
      >
        {actionLabel}
      </Button>
    </div>
  );
}

