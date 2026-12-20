"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  BellRing,
  CheckCircle2,
  Delete,
  HandPlatter,
  Lock,
  LogOut,
  Plus,
  Smartphone,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VegIcon } from "@/components/shared/veg-icon";
// import { ConnectionPill } from "@/components/shared/connection-pill";
import {
  addExtraItemToOrder,
  collectTablePayment,
  createOrder,
  dismissStaffCall,
  fetchMenuItems,
  fetchOrders,
  fetchStaffCalls,
  fetchTables,
  subscribeToRestaurantEvents,
  updateOrderStatus,
} from "@/lib/api";
import { playAlertBeep, unlockAudio } from "@/lib/sound";
import {
  cn,
  formatINR,
  formatRelativeTime,
  shortOrderId,
} from "@/lib/utils";
import type {
  MenuItem,
  Order,
  PaymentMethod,
  RestaurantTable,
  StaffCall,
} from "@/types/database";

const STAFF_PIN = process.env.NEXT_PUBLIC_STAFF_PIN || "1234";
const SESSION_KEY = "sk_staff_authenticated";

export function StaffApp({ embedded = false }: { embedded?: boolean }) {
  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const pinRef = useRef("");
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [staffCalls, setStaffCalls] = useState<StaffCall[]>([]);
  const [selectedTable, setSelectedTable] = useState<RestaurantTable | null>(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [extraNote, setExtraNote] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCallCountRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem(SESSION_KEY) === "1") {
      setAuthed(true);
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [t, o, m, c] = await Promise.all([
        fetchTables(),
        fetchOrders(),
        fetchMenuItems(),
        fetchStaffCalls(),
      ]);
      setTables(t);
      setOrders(o);
      setMenuItems(m);

      // Ring only when a genuinely new call appears after the initial sync.
      const prev = prevCallCountRef.current;
      if (prev !== null && c.length > prev) {
        if (soundEnabled) {
          unlockAudio();
          playAlertBeep();
        }
        toast.warning("New Call Staff alert! A table needs assistance.");
      }
      prevCallCountRef.current = c.length;
      setStaffCalls(c);
    } catch (err) {
      console.error(err);
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (!authed) return;
    void loadAll();
    const unsub = subscribeToRestaurantEvents({
      onOrdersChange: () => { void loadAll(); },
      onTablesChange: () => { void loadAll(); },
      onMenuChange: () => { void loadAll(); },
      onStaffCallsChange: () => { void loadAll(); },
    });
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, [authed, loadAll]);

  const handlePinDigit = useCallback((digit: string) => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
      pinRef.current = "";
    }
    setPinError("");
    if (pinRef.current.length >= 4) return;
    const next = (pinRef.current + digit).slice(0, 4);
    pinRef.current = next;
    setPinInput(next);
    if (next.length === 4) {
      if (next === STAFF_PIN) {
        unlockAudio();
        sessionStorage.setItem(SESSION_KEY, "1");
        setAuthed(true);
        toast.success("Welcome! Staff login successful");
      } else {
        setPinError(
          STAFF_PIN === "1234"
            ? "Wrong PIN. Try 1234."
            : "Wrong PIN. Please try again."
        );
        resetTimerRef.current = setTimeout(() => {
          pinRef.current = "";
          setPinInput("");
          resetTimerRef.current = null;
        }, 350);
      }
    }
  }, []);

  const handlePinBackspace = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    const next = pinRef.current.slice(0, -1);
    pinRef.current = next;
    setPinInput(next);
    setPinError("");
  }, []);

  useEffect(() => {
    if (authed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") handlePinDigit(e.key);
      else if (e.key === "Backspace") handlePinBackspace();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authed, handlePinDigit, handlePinBackspace]);

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    setAuthed(false);
    pinRef.current = "";
    setPinInput("");
  }

  const activeTableOrders = useMemo(() => {
    if (!selectedTable) return [];
    return orders.filter(
      (o) =>
        (o.table_id === selectedTable.id ||
          o.table_number === selectedTable.table_number) &&
        o.payment_status === "pending"
    );
  }, [selectedTable, orders]);

  const tableUnpaidTotal = useMemo(() => activeTableOrders.reduce((s, o) => s + o.total, 0),
    [activeTableOrders]
  );

  async function handleDismissCall(callId: string) {
    await dismissStaffCall(callId);
    toast.success("Alert dismissed");
    void loadAll();
  }

  async function handleMarkServed(orderId: string) {
    await updateOrderStatus(orderId, "served");
    toast.success("Order marked Served!");
    void loadAll();
  }

  async function handleAddExtraItem(item: MenuItem) {
    if (!selectedTable) return;
    try {
      const targetOrder = activeTableOrders[0];
      if (targetOrder) {
        await addExtraItemToOrder(targetOrder.id, item, 1, extraNote.trim());
      } else {
        await createOrder({
          tableId: selectedTable.id,
          tableNumber: selectedTable.table_number,
          items: [
            {
              menuItemId: item.id,
              name: item.name,
              price: item.price,
              qty: 1,
              note: extraNote.trim(),
            },
          ],
        });
      }
      setExtraNote("");
      setShowAddPicker(false);
      toast.success(`Added ${item.name} to Table ${selectedTable.table_number}`);
      loadAll;
    } catch (err) {
      console.error(err);
      toast.error("Failed to add item");
    }
  }

  async function handleCollectPayment(method: PaymentMethod) {
    if (!selectedTable) return;
    try {
      await collectTablePayment(selectedTable.id, method);
      toast.success(
        `Table ${selectedTable.table_number} paid via ${method.toUpperCase()} is now Free`
      );
      setSelectedTable(null);
      loadAll;
    } catch (err) {
      console.error(err);
      toast.error("Could not complete payment");
    }
  }

  // PIN Login Screen
  if (!authed) {
    return (
      <div className={cn("flex flex-col items-center justify-center bg-background hero-glow p-5", embedded ? "min-h-[60vh] rounded-2xl border border-border" : "min-h-screen")}>
        <div className="w-full max-w-sm rounded-3xl border border-border bg-surface p-7 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-saffron to-orange-600 shadow-lg shadow-saffron/25">
            <Lock className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">
            Staff App Login
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
             PIN - {STAFF_PIN === "1234" ? (
              <>
                {" "}
                 Default PIN: <span className="font-bold text-saffron">1234</span>
              </>
            ) : (
              "Enter your 4-digit staff PIN"
            )}
          </p>

          {/* PIN dots */}
          <div className="mt-6 flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-4 w-4 rounded-full border-2 transition-all",
                  pinInput.length > idx
                    ? "scale-110 border-saffron bg-saffron"
                    : "border-zinc-600 bg-zinc-900"
                )}
              />
            ))}
          </div>
          {pinError && (
            <p className="mt-3 text-xs font-semibold text-red-400">{pinError}</p>
          )}

          {/* Numeric Keypad */}
          <div className="mt-6 grid grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                onClick={() => handlePinDigit(d)}
                className="flex h-14 items-center justify-center rounded-2xl border border-border bg-surface-elevated text-xl font-bold text-white transition hover:border-saffron hover:bg-saffron/10 active:scale-95"
              >
                {d}
              </button>
            ))}
            <Link
              href="/"
              className="flex h-14 items-center justify-center rounded-2xl border border-border bg-zinc-950 text-xs font-semibold text-zinc-400 hover:text-white"
            >
              Home
            </Link>
            <button
              onClick={() => handlePinDigit("0")}
              className="flex h-14 items-center justify-center rounded-2xl border border-border bg-surface-elevated text-xl font-bold text-white transition hover:border-saffron hover:bg-saffron/10 active:scale-95"
            >
              0
            </button>
            <button
              onClick={handlePinBackspace}
              className="flex h-14 items-center justify-center rounded-2xl border border-border bg-surface-elevated text-zinc-300 hover:text-white active:scale-95"
              aria-label="Delete digit"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-10">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-elevated text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">
                Staff / Waiter App{" "}
                <span className="text-xs font-medium text-saffron">
                  
                </span>
              </h1>
              <p className="text-[11px] text-zinc-400">
                Smart Order Restaurant  12 Tables
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* <ConnectionPill /> */}
            <Button
              variant={soundEnabled ? "secondary" : "destructive"}
              size="sm"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  unlockAudio();
                  playAlertBeep();
                  toast.success("Staff call sound enabled");
                }
              }}
              className="h-9"
            >
              <BellRing className="h-4 w-4" />
              {soundEnabled ? "Sound On" : "Muted"}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Lock
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-5">
        {/* Call Staff Alerts List */}
        <section className="rounded-2xl border border-amber-500/35 bg-amber-950/15 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-400" />
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
                Call Staff Alerts ({staffCalls.length})
              </h2>
            </div>
          </div>

          {staffCalls.length === 0 ? (
            <p className="mt-2.5 text-xs text-zinc-400">
              No active calls - all tables are attended.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {staffCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-surface p-3"
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      Table {call.table_number ?? "?"} needs Staff -{" "}
                      <span className="text-amber-300">
                        {formatRelativeTime(call.created_at, nowMs)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">{call.reason}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleDismissCall(call.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Dismiss
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Table Status Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-white">
            All Tables Grid 
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="h-3 w-3 rounded-full bg-emerald-500" /> Free
            </span>
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="h-3 w-3 rounded-full bg-red-500" /> Occupied
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="h-3 w-3 rounded-full bg-amber-400" /> Bill Pending
            </span>
          </div>
        </div>

        {/* 12 Tables Grid */}
        <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
          {tables.map((t) => {
            const tblOrders = orders.filter(
              (o) =>
                (o.table_id === t.id || o.table_number === t.table_number) &&
                o.payment_status === "pending"
            );
            const hasReady = tblOrders.some((o) => o.status === "ready");
            const tblTotal = tblOrders.reduce((s, o) => s + o.total, 0);
            const hasCall = staffCalls.some((c) => c.table_id === t.id);
            // Derive status from live pending orders to avoid stale table-status drift.
            const derivedStatus =
              tblOrders.length === 0
                ? "free"
                : tblOrders.every((o) => o.status === "served")
                  ? "bill_pending"
                  : "occupied";

            const style =
              derivedStatus === "free"
                ? "border-emerald-500/45 bg-emerald-950/25 hover:border-emerald-400"
                : derivedStatus === "bill_pending"
                  ? "border-amber-500/60 bg-amber-950/30 hover:border-amber-400"
                  : "border-red-500/55 bg-red-950/25 hover:border-red-400";

            return (
              <button
                key={t.id}
                onClick={() => setSelectedTable(t)}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition hover:-translate-y-0.5 active:scale-[0.98]",
                  style
                )}
              >
                {hasCall && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-zinc-950 animate-bounce">
                    <BellRing className="h-3.5 w-3.5" />
                  </span>
                )}
                <div>
                  <div className="text-2xl font-black text-white">
                    Table {t.table_number}
                  </div>
                  <div
                    className={cn(
                      "mt-1 text-xs font-bold uppercase tracking-wider",
                      derivedStatus === "free"
                        ? "text-emerald-400"
                        : derivedStatus === "bill_pending"
                          ? "text-amber-300"
                          : "text-red-400"
                    )}
                  >
                    {derivedStatus === "free"
                      ? "Free"
                      : derivedStatus === "bill_pending"
                        ? "Bill Pending"
                        : "Occupied"}
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <span className="text-sm font-extrabold text-white">
                    {tblTotal > 0 ? formatINR(tblTotal) : "--"}
                  </span>
                  {hasReady && (
                    <Badge variant="success" className="text-[10px]">
                      Ready!
                    </Badge>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      </main>

      {/* Table Detail Drawer / Modal */}
      {selectedTable && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="flex max-h-[90vh] w-full max-w-lg animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="text-xl font-extrabold text-white">
                  Table {selectedTable.table_number}
                </h3>
                <p className="text-xs capitalize text-zinc-400">
                  Status: {(activeTableOrders.length === 0
                    ? "free"
                    : activeTableOrders.every((o) => o.status === "served")
                      ? "bill_pending"
                      : "occupied").replace("_", " ")}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedTable(null);
                  setShowAddPicker(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-elevated text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Add Extra Item toggle */}
              {!showAddPicker ? (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowAddPicker(true)}
                >
                  <Plus className="h-4 w-4" />
                  Add Extra Item 
                </Button>
              ) : (
                <div className="rounded-2xl border border-saffron/40 bg-surface-elevated p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-saffron uppercase">
                      Select Dish to Add
                    </span>
                    <button
                      onClick={() => setShowAddPicker(false)}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                  <input
                    type="text"
                    value={extraNote}
                    onChange={(e) => setExtraNote(e.target.value)}
                    placeholder="Optional note (e.g. Less spicy)"
                    className="h-9 w-full rounded-xl border border-border bg-zinc-950 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-saffron focus:outline-none"
                  />
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {menuItems
                      .filter((m) => m.is_available && m.stock > 0)
                      .map((m) => (
                        <button
                          key={m.id}
                          onClick={() => handleAddExtraItem(m)}
                          className="flex w-full items-center justify-between rounded-xl border border-border bg-zinc-950/70 px-3 py-2 text-left text-xs hover:border-saffron"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <VegIcon />
                            <span className="truncate font-semibold text-white">
                              {m.name}
                            </span>
                          </div>
                          <span className="ml-2 shrink-0 font-bold text-saffron">
                            +{formatINR(m.price)}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Active Orders */}
              {activeTableOrders.length === 0 ? (
                <div className="rounded-2xl border border-border bg-surface-elevated py-10 text-center text-sm text-zinc-400">
                  No active unpaid orders on this table.
                </div>
              ) : (
                activeTableOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-border bg-surface-elevated p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-400">
                        {shortOrderId(ord.id)}
                      </span>
                      <Badge
                        variant={
                          ord.status === "ready"
                            ? "success"
                            : ord.status === "preparing"
                              ? "warning"
                              : ord.status === "new"
                                ? "danger"
                                : "info"
                        }
                      >
                        {ord.status.toUpperCase()}
                      </Badge>
                    </div>
                    <ul className="space-y-1.5 text-sm">
                      {(ord.order_items || []).map((it) => (
                        <li key={it.id} className="flex justify-between">
                          <div>
                            <span className="font-semibold text-white">
                              {it.qty}- {it.item_name}
                            </span>
                            {it.note && (
                              <span className="block text-xs text-amber-300">
                                Note: {it.note}
                              </span>
                            )}
                          </div>
                          <span className="text-zinc-300">
                            {formatINR(it.unit_price * it.qty)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between border-t border-border pt-2.5 text-sm font-bold">
                      <span className="text-zinc-400">Order Total (incl. GST)</span>
                      <span className="text-white">{formatINR(ord.total)}</span>
                    </div>
                    {ord.status !== "served" && (
                      <Button
                        size="sm"
                        variant="success"
                        className="w-full"
                        onClick={() => handleMarkServed(ord.id)}
                      >
                        <HandPlatter className="h-4 w-4" />
                        Mark Served
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Collect Payment Footer */}
            {activeTableOrders.length > 0 && (
              <div className="border-t border-border bg-surface p-5 space-y-3">
                <div className="flex items-center justify-between text-base font-extrabold">
                  <span className="text-zinc-300">Total Payable</span>
                  <span className="text-saffron">{formatINR(tableUnpaidTotal)}</span>
                </div>

                {activeTableOrders.length > 0 && activeTableOrders.every((o) => o.payment_status === "paid") ? (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-300">
                    Payment received online. Table can be closed.
                  </div>
                ) : activeTableOrders.some((o) => o.payment_method === "cash" && o.payment_status === "pending") ? (
                  <Button
                    variant="warning"
                    className="w-full"
                    onClick={() => handleCollectPayment("cash")}
                  >
                    <Banknote className="h-4 w-4" />
                    Collect Cash (Customer requested)
                  </Button>
                ) : (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
                    Waiting for customer to complete payment from their table. Staff can collect only after cash is requested by customer.
                  </div>
                )}

                {activeTableOrders.some((o) => !o.payment_method && o.payment_status === "pending") && (
                  <p className="text-[11px] text-zinc-500">
                    Payment buttons are locked until the customer selects Cash/UPI on their screen.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
