"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Clock,
  Flame,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  QrCode,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
// import { ConnectionPill } from "@/components/shared/connection-pill";
import { SalesChart, type DailySalesPoint } from "@/components/dashboard/sales-chart";
import { MenuManager } from "@/components/dashboard/menu-manager";
import { TableQrManager } from "@/components/dashboard/table-qr-manager";
import { WhatsAppPanel } from "@/components/dashboard/whatsapp-panel";
import { KitchenBoard } from "@/components/kitchen/kitchen-board";
import { StaffApp } from "@/components/staff/staff-app";
import {
  fetchMenuItems,
  fetchOrders,
  fetchRestaurant,
  fetchStaffCalls,
  fetchTables,
  subscribeToRestaurantEvents,
  updateMenuItem,
  updateOrderStatus,
} from "@/lib/api";
import { DEMO_RESTAURANT } from "@/lib/demo-data";
import { playAlertBeep, unlockAudio } from "@/lib/sound";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn, formatINR, formatTime, shortOrderId } from "@/lib/utils";
import type {
  MenuItem,
  Order,
  OrderStatus,
  Restaurant,
  RestaurantTable,
  StaffCall,
} from "@/types/database";

type TabKey = "overview" | "menu" | "tables" | "whatsapp" | "kitchen" | "staff";
const OWNER_SESSION_KEY = "sk_owner_authenticated";

export function OwnerDashboard() {
  const [authed, setAuthed] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [email, setEmail] = useState("owner@gmail.com");
  const [password, setPassword] = useState("password");
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [restaurant, setRestaurant] = useState<Restaurant>(DEMO_RESTAURANT);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [staffCalls, setStaffCalls] = useState<StaffCall[]>([]);
  const [staffSoundEnabled, setStaffSoundEnabled] = useState(true);
  const prevStaffCallCountRef = useRef<number | null>(null);

  useEffect(() => {
    async function checkSession() {
      const sb = getSupabaseClient();
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data.session) setAuthed(true);
      } else if (
        typeof window !== "undefined" &&
        sessionStorage.getItem(OWNER_SESSION_KEY) === "1"
      ) {
        setAuthed(true);
      }
      setAuthChecking(false);
    }
    void checkSession();
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [rest, ord, menu, tbls, calls] = await Promise.all([
        fetchRestaurant(),
        fetchOrders(),
        fetchMenuItems(),
        fetchTables(),
        fetchStaffCalls(),
      ]);
      setRestaurant(rest);
      setOrders(ord);
      setMenuItems(menu);
      setTables(tbls);

      const prev = prevStaffCallCountRef.current;
      if (prev !== null && calls.length > prev) {
        if (staffSoundEnabled) {
          unlockAudio();
          playAlertBeep();
        }
        toast.warning("Staff call: a table needs assistance.");
      }
      prevStaffCallCountRef.current = calls.length;
      setStaffCalls(calls);
    } catch (err) {
      console.error(err);
    }
  }, [staffSoundEnabled]);

  useEffect(() => {
    if (!authed) return;
    void loadAll();
    return subscribeToRestaurantEvents({
      onOrdersChange: () => { void loadAll(); },
      onTablesChange: () => { void loadAll(); },
      onMenuChange: () => { void loadAll(); },
      onStaffCallsChange: () => { void loadAll(); },
    });
  }, [authed, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const sb = getSupabaseClient();
      const isDemoCreds =
        email.trim().toLowerCase() === "owner@gmail.com" && password === "password";

      if (sb) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (!error) {
          setAuthed(true);
          toast.success("Logged in via Supabase Auth!");
          return;
        }
        // Fallback for local/demo QA when Supabase is configured but demo owner user is not.
        if (isDemoCreds) {
          sessionStorage.setItem(OWNER_SESSION_KEY, "1");
          setAuthed(true);
          toast.success("Welcome, Owner! (Local Demo Mode)");
          return;
        }
        toast.error(error.message);
        return;
      }

      if (isDemoCreds) {
        sessionStorage.setItem(OWNER_SESSION_KEY, "1");
        setAuthed(true);
        toast.success("Welcome, Owner! (Local Demo Mode)");
      } else {
        toast.error("Invalid credentials. Use owner@gmail.com / password");
      }
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    sessionStorage.removeItem(OWNER_SESSION_KEY);
    setAuthed(false);
  }

  // KPI Analytics
  const todayStr = new Date().toDateString();
  const todayOrders = useMemo(() => orders.filter((o) => new Date(o.created_at).toDateString() === todayStr),
    [orders, todayStr]
  );

  const todaySales = useMemo(() => todayOrders.reduce((s, o) => s + o.total, 0),
    [todayOrders]
  );

  const liveOrders = useMemo(() => orders.filter((o) => o.status !== "served"),
    [orders]
  );

  const avgPrepMins = useMemo(() => {
    const completed = orders.filter((o) => o.preparing_at && o.ready_at);
    if (completed.length === 0) return 12;
    const totalMins = completed.reduce((sum, o) => {
      const diff =
        (new Date(o.ready_at!).getTime() -
          new Date(o.preparing_at!).getTime()) /
        60000;
      return sum + Math.max(1, diff);
    }, 0);
    return Math.round(totalMins / completed.length);
  }, [orders]);

  // Last 7 days bar chart data
  const salesChartData = useMemo<DailySalesPoint[]>(() => {
    const points: DailySalesPoint[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toDateString();
      const label =
        i === 0
          ? "Today"
          : d.toLocaleDateString("en-IN", { weekday: "short" });
      const dayOrders = orders.filter(
        (o) => new Date(o.created_at).toDateString() === key
      );
      points.push({
        label,
        sales: Math.round(dayOrders.reduce((s, o) => s + o.total, 0)),
        orders: dayOrders.length,
      });
    }
    return points;
  }, [orders]);

  // Top 5 selling items
  const topSellingItems = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>;
    orders.forEach((o) => {
      (o.order_items || []).forEach((it) => {
        const prev = map.get(it.item_name) || {
          name: it.item_name,
          qty: 0,
          revenue: 0,
        };
        prev.qty += it.qty;
        prev.revenue += it.qty * it.unit_price;
        map.set(it.item_name, prev);
      });
    });
    return Array.from(map.values())
      .sort((a: any, b: any) => b.qty - a.qty)
      .slice(0, 5);
  }, [orders]);

  const maxTopQty = topSellingItems[0]?.qty || 1;

  // Low stock alerts (stock < 5)
  const lowStockItems = useMemo(() => menuItems.filter((m) => m.stock < 5),
    [menuItems]
  );

  async function quickRestock(item: MenuItem) {
    await updateMenuItem(item.id, { stock: 20, is_available: true });
    toast.success(`Restocked ${item.name} to 20 units`);
    void loadAll();
  }

  async function handleOrderStatusQuick(orderId: string, status: OrderStatus) {
    await updateOrderStatus(orderId, status);
    toast.success(`Order updated to ${status}`);
    void loadAll();
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-zinc-400">
        Loading Owner Dashboard...
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background hero-glow p-5">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-7 shadow-2xl space-y-5"
        >
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-saffron to-orange-600 shadow-lg shadow-saffron/25">
              <Lock className="h-7 w-7 text-white" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-white">
              Owner Dashboard
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Smart Order Restaurant - Vadodara, Gujarat
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Owner Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@gmail.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="--------"
              required
            />
          </div>

          <Button size="lg" className="w-full" disabled={loginLoading}>
            {loginLoading ? "Signing in..." : "Sign In to Dashboard"}
          </Button>

          <div className="rounded-xl border border-border bg-surface-elevated p-3 text-center text-[11px] text-zinc-400">
            Default login: <span className="font-semibold text-white">owner@gmail.com</span> /{" "}
            <span className="font-semibold text-white">password</span>
            {isSupabaseConfigured
              ? " (via Supabase Auth)"
              : " (Local Demo Mode)"}
          </div>

          <Link
            href="/"
            className="block text-center text-xs text-zinc-400 hover:text-saffron"
          >
            Back to App Hub
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-12">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-elevated text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-saffron to-orange-600">
              <LayoutDashboard className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">
                {restaurant.name} -{" "}
                <span className="text-saffron">Owner Dashboard</span>
              </h1>
              <p className="text-[11px] text-zinc-400">{restaurant.address}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {staffCalls.length > 0 && (
              <button
                onClick={() => setActiveTab("staff")}
                className="inline-flex items-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                title="Open Staff tab to view call alerts"
              >
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                {staffCalls.length} Staff Call{staffCalls.length > 1 ? "s" : ""}
              </button>
            )}
            <Button
              variant={staffSoundEnabled ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                const next = !staffSoundEnabled;
                setStaffSoundEnabled(next);
                if (next) {
                  unlockAudio();
                  playAlertBeep();
                  toast.success("Staff call sound enabled");
                }
              }}
            >
              {staffSoundEnabled ? "Call Sound On" : "Call Sound Off"}
            </Button>
            {/* <ConnectionPill /> */}
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 md:px-6">
          {[
            { id: "overview" as TabKey, label: "Overview", icon: BarChart3 },
            { id: "kitchen" as TabKey, label: "Kitchen Display", icon: Flame },
            { id: "staff" as TabKey, label: "Staff / Waiter", icon: UtensilsCrossed },
            { id: "menu" as TabKey, label: "Menu Management", icon: ShoppingBag },
            { id: "tables" as TabKey, label: "Table QR Codes", icon: QrCode },
            { id: "whatsapp" as TabKey, label: "WhatsApp Alerts", icon: MessageCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition",
                  active
                    ? "border-saffron text-saffron"
                    : "border-transparent text-zinc-400 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 md:px-6">
        {/* RED STOCK ALERT BANNER (stock < 5) */}
        {lowStockItems.length > 0 && (
          <div className="rounded-2xl border border-red-500/50 bg-red-950/30 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/20 text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-red-300">
                    Low Stock Alert ({lowStockItems.length} items below 5 units!)
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {lowStockItems.map((it) => (
                      <div
                        key={it.id}
                        className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-zinc-950/70 px-3 py-1 text-xs"
                      >
                        <span className="font-semibold text-white">
                          {it.name}
                        </span>
                        <span className="font-bold text-red-400">
                          {it.stock} left
                        </span>
                        <button
                          onClick={() => quickRestock(it)}
                          className="text-[11px] font-bold text-emerald-400 hover:underline"
                        >
                          +20
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "overview" && (
          <>
            {/* Top 4 KPI Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                title="Today's Sales"
                value={formatINR(todaySales)}
                sub="incl. 5% GST"
                icon={IndianRupee}
                accent="text-saffron bg-saffron/15"
              />
              <KpiCard
                title="Total Orders"
                value={String(todayOrders.length)}
                sub={`${orders.length} in last 7 days`}
                icon={ShoppingBag}
                accent="text-sky-400 bg-sky-500/15"
              />
              <KpiCard
                title="Live Orders"
                value={String(liveOrders.length)}
                sub="Active in kitchen"
                icon={Flame}
                accent="text-red-400 bg-red-500/15"
              />
              <KpiCard
                title="Avg Prep Time"
                value={`${avgPrepMins} mins`}
                sub="Kitchen speed"
                icon={Clock}
                accent="text-emerald-400 bg-emerald-500/15"
              />
            </section>

            {/* Chart + Top 5 Items */}
            <section className="grid gap-5 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Last 7 Days Sales</CardTitle>
                    <p className="mt-1 text-xs text-zinc-400">
                      Daily revenue overview (Rs.)
                    </p>
                  </div>
                  <Badge variant="default">
                    <TrendingUp className="h-3 w-3" />
                    Live
                  </Badge>
                </CardHeader>
                <CardContent>
                  <SalesChart data={salesChartData} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top 5 Selling Items</CardTitle>
                  <p className="mt-1 text-xs text-zinc-400">
                    Ranked by quantity ordered
                  </p>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {topSellingItems.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      No order data yet.
                    </p>
                  ) : (
                    topSellingItems.map((item, idx) => (
                      <div key={item.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate font-semibold text-white">
                            <span className="mr-1.5 text-saffron font-black">
                              #{idx + 1}
                            </span>
                            {item.name}
                          </span>
                          <span className="ml-2 shrink-0 font-bold text-zinc-300">
                            {item.qty} sold
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-saffron to-amber-400"
                            style={{
                              width: `${Math.round((item.qty / maxTopQty) * 100)}%`,
                            }}
                          />
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          Revenue: {formatINR(item.revenue)}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </section>

            {/* Live Orders Table */}
            <Card>
              <CardHeader>
                <CardTitle>Recent & Live Orders</CardTitle>
                <p className="mt-1 text-xs text-zinc-400">
                  Real-time order feed synced with Kitchen & Staff apps
                </p>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="py-3 pr-4">Order ID</th>
                      <th className="py-3 pr-4">Table</th>
                      <th className="py-3 pr-4">Items</th>
                      <th className="py-3 pr-4">Total</th>
                      <th className="py-3 pr-4">Payment</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Time</th>
                      <th className="py-3 text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {orders.slice(0, 10).map((ord) => (
                      <tr key={ord.id} className="hover:bg-surface-elevated/40">
                        <td className="py-3 pr-4 font-mono text-xs font-bold text-zinc-200">
                          {shortOrderId(ord.id)}
                        </td>
                        <td className="py-3 pr-4 font-bold text-white">
                          Table {ord.table_number ?? "?"}
                        </td>
                        <td className="py-3 pr-4 text-xs text-zinc-300 max-w-[220px] truncate">
                          {(ord.order_items || [])
                            .map((i) => `${i.qty}x ${i.item_name}`)
                            .join(", ")}
                        </td>
                        <td className="py-3 pr-4 font-bold text-saffron">
                          {formatINR(ord.total)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              ord.payment_status === "paid" ? "success" : "warning"
                            }
                          >
                            {ord.payment_status === "paid"
                              ? `PAID (${(ord.payment_method || "upi").toUpperCase()})`
                              : "PENDING"}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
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
                        </td>
                        <td className="py-3 pr-4 text-xs text-zinc-400">
                          {formatTime(ord.created_at)}
                        </td>
                        <td className="py-3 text-right">
                          {ord.status === "new" && (
                            <Button
                              size="sm"
                              variant="warning"
                              onClick={() => handleOrderStatusQuick(ord.id, "preparing")
                              }
                            >
                              Prepare
                            </Button>
                          )}
                          {ord.status === "preparing" && (
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() => handleOrderStatusQuick(ord.id, "ready")}
                            >
                              Ready
                            </Button>
                          )}
                          {ord.status === "ready" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleOrderStatusQuick(ord.id, "served")}
                            >
                              Serve
                            </Button>
                          )}
                          {ord.status === "served" && (
                            <span className="text-xs text-zinc-500">Done</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === "menu" && (
          <MenuManager items={menuItems} onChanged={loadAll} />
        )}

        {activeTab === "tables" && (
          <TableQrManager tables={tables} restaurantName={restaurant.name} />
        )}

        {activeTab === "kitchen" && <KitchenBoard embedded />}

        {activeTab === "staff" && <StaffApp embedded />}

        {activeTab === "whatsapp" && (
          <WhatsAppPanel
            orders={orders}
            todaySales={todaySales}
            todayOrdersCount={todayOrders.length}
            avgPrepMins={avgPrepMins}
            topItemName={topSellingItems[0]?.name || "Paneer Butter Masala"}
          />
        )}
      </main>
    </div>
  );
}

function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  sub: string;
  icon: typeof IndianRupee;
  accent: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-black tracking-tight text-white">
            {value}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{sub}</p>
        </div>
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl",
            accent
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
}
