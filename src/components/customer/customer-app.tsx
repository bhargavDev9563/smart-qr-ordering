"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  ChevronLeft,
  Flame,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VegIcon } from "@/components/shared/veg-icon";
import { SpicyIndicator } from "@/components/shared/spicy-indicator";
import { FoodImage } from "@/components/shared/food-image";
// import { ConnectionPill } from "@/components/shared/connection-pill";
import { CartDrawer } from "@/components/customer/cart-drawer";
import { OrderTracker } from "@/components/customer/order-tracker";
import { GoogleReview } from "@/components/customer/google-review";
import {
  createOrder,
  createStaffCall,
  fetchMenuItems,
  fetchOrders,
  fetchRestaurant,
  fetchTableByNumber,
  recordCustomerPayment,
  subscribeToRestaurantEvents,
} from "@/lib/api";
import { calculateBill, cn, formatINR } from "@/lib/utils";
import {
  MENU_CATEGORIES,
  type CartItem,
  type MenuCategory,
  type MenuItem,
  type Order,
  type PaymentMethod,
  type Restaurant,
  type RestaurantTable,
} from "@/types/database";

type ViewMode = "menu" | "tracking" | "review";

export function CustomerApp({ tableNumber }: { tableNumber: number }) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [table, setTable] = useState<RestaurantTable | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("menu");
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | "All">("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [callingStaff, setCallingStaff] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [rest, tbl, items] = await Promise.all([
        fetchRestaurant(),
        fetchTableByNumber(tableNumber),
        fetchMenuItems(),
      ]);
      setRestaurant(rest);
      setTable(tbl);
      setMenuItems(items);
      setLoadError(null);
      setLoading(false);

      // Find latest unpaid order for this table
      try {
        const orders = await fetchOrders();
        const existing = orders.find(
          (o) =>
            (o.table_id === tbl?.id || o.table_number === tableNumber) &&
            o.payment_status === "pending"
        );
        if (existing) {
          setActiveOrder(existing);
        } else {
          setActiveOrder((prev) =>
            prev && orders.some((o) => o.id === prev.id)
              ? orders.find((o) => o.id === prev.id) || prev
              : null
          );
        }
      } catch (err) {
        console.error(err);
        toast.error("Could not check for an active order. Please refresh the page.");
      }
    } catch (err) {
      console.error(err);
      const code = (err as { code?: string })?.code;
      const msg =
        code === "PGRST205"
          ? "Database tables not found yet. Run supabase/schema.sql in Supabase SQL Editor."
          : "Could not load menu. Please check your connection.";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tableNumber]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Realtime sync for order tracking & menu availability
  useEffect(() => {
    return subscribeToRestaurantEvents({
      onOrdersChange: () => { void loadData(); },
      onMenuChange: () => { void loadData(); },
      onTablesChange: () => { void loadData(); },
    });
  }, [loadData]);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menuItems, selectedCategory, search]);

  const groupedItems = useMemo(() => {
    const map = new Map<MenuCategory, MenuItem[]>;
    MENU_CATEGORIES.forEach((cat) => {
      const list = filteredItems.filter((i) => i.category === cat);
      if (list.length > 0) map.set(cat, list);
    });
    return map;
  }, [filteredItems]);

  const cartQtyMap = useMemo(() => {
    const m = new Map<string, CartItem>;
    cart.forEach((c) => m.set(c.menuItem.id, c));
    return m;
  }, [cart]);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0),
    [cart]
  );

  const cartBill = useMemo(() => {
    const sub = cart.reduce((sum, i) => sum + i.menuItem.price * i.qty, 0);
    return calculateBill(sub, restaurant?.gst_percent ?? 0);
  }, [cart, restaurant?.gst_percent]);

  function addToCart(item: MenuItem) {
    if (!item.is_available || item.stock <= 0) return;
    setCart((prev) => {
      const found = prev.find((c) => c.menuItem.id === item.id);
      if (found) {
        if (found.qty >= item.stock) {
          toast.warning(`Only ${item.stock} available in stock`);
          return prev;
        }
        return prev.map((c) =>
          c.menuItem.id === item.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { menuItem: item, qty: 1, note: "" }];
    });
  }

  function updateQty(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.menuItem.id !== menuItemId) return c;
          const next = c.qty + delta;
          if (next > c.menuItem.stock) {
            toast.warning(`Only ${c.menuItem.stock} available`);
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((c) => c.qty > 0)
    );
  }

  function updateNote(menuItemId: string, note: string) {
    setCart((prev) =>
      prev.map((c) => (c.menuItem.id === menuItemId ? { ...c, note } : c))
    );
  }

  function removeItem(menuItemId: string) {
    setCart((prev) => prev.filter((c) => c.menuItem.id !== menuItemId));
  }

  async function handlePlaceOrder() {
    if (!table || !restaurant || cart.length === 0) return;
    setSubmitting(true);
    try {
      const placed = await createOrder({
        tableId: table.id,
        tableNumber,
        gstPercent: restaurant.gst_percent,
        items: cart.map((c) => ({
          menuItemId: c.menuItem.id,
          name: c.menuItem.name,
          price: c.menuItem.price,
          qty: c.qty,
          note: c.note.trim(),
        })),
      });
      setActiveOrder(placed);
      setCart([]);
      setCartOpen(false);
      setViewMode("tracking");
      toast.success("Order sent to kitchen!");
    } catch (err) {
      console.error(err);
      toast.error("Failed to place order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCallStaff() {
    if (!table) return;
    setCallingStaff(true);
    try {
      await createStaffCall(table.id, tableNumber, "Guest pressed Call Staff button");
      toast.success(`Staff alerted for Table ${tableNumber}. Staff is on the way.`);
    } catch (err) {
      console.error(err);
      toast.error("Could not alert staff. Please wave to our team.");
    } finally {
      setCallingStaff(false);
    }
  }

  async function handlePay(method: PaymentMethod) {
    if (!activeOrder || !table) return;
    try {
      await recordCustomerPayment(activeOrder.id, table.id, method);
      const updatedOrder: Order = {
        ...activeOrder,
        payment_method: method,
        payment_status: method === "cash" ? "pending" : "paid",
      };
      setActiveOrder(updatedOrder);

      if (method === "cash") {
        toast.success("Cash bill requested! Staff will visit your table shortly.");
      } else {
        toast.success("Payment received! Thank you.");
        setViewMode("review");
      }
    } catch (err) {
      console.error(err);
      toast.error("Payment update failed.");
    }
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-lg">
        <div className="mx-auto max-w-2xl px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-zinc-400 hover:text-white"
                title="All Apps"
              >
                <ChevronLeft className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Flame className="h-4 w-4 shrink-0 text-saffron fill-saffron/30" />
                  <h1 className="truncate text-sm font-extrabold text-white sm:text-base">
                    {restaurant?.name}
                  </h1>
                </div>
                <p className="flex items-center gap-1 truncate text-[11px] text-zinc-400">
                  <MapPin className="h-3 w-3 shrink-0 text-saffron" />
                  Vadodara, Gujarat
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="default" className="px-3 py-1 text-xs font-extrabold">
                Table {tableNumber}
              </Badge>
              <button
                onClick={handleCallStaff}
                disabled={callingStaff}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 active:scale-95 disabled:opacity-50"
                title="Call Staff"
              >
                <BellRing className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Call Staff</span>
              </button>
            </div>
          </div>

          {/* Active order quick banner when browsing menu */}
          {activeOrder && viewMode === "menu" && (
            <button
              onClick={() => setViewMode("tracking")}
              className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-saffron/40 bg-saffron/10 px-3.5 py-2 text-left text-xs transition hover:bg-saffron/15"
            >
              <span className="flex items-center gap-2 font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5 text-saffron animate-pulse" />
                Live Order:{" "}
                <span className="capitalize text-saffron">{activeOrder.status}</span>
              </span>
              <span className="font-bold text-saffron">Track Order</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
        {/* Status strip */}
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs text-zinc-400">
            {viewMode === "menu"
              ? "Welcome! Choose your favorite dishes."
              : viewMode === "tracking"
                ? "Live order tracking"
                : "Thank you!"}
          </p>
          {/* <ConnectionPill /> */}
        </div>

        {loading ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="h-28 animate-pulse rounded-2xl border border-border bg-surface"
              />
            ))}
          </div>
        ) : viewMode === "review" && activeOrder && restaurant ? (
          <GoogleReview
            order={activeOrder}
            restaurant={restaurant}
            tableNumber={tableNumber}
            onBackToMenu={() => {
              setActiveOrder(null);
              setViewMode("menu");
            }}
          />
        ) : viewMode === "tracking" && activeOrder && restaurant ? (
          <OrderTracker
            order={activeOrder}
            restaurant={restaurant}
            tableNumber={tableNumber}
            onOrderMore={() => setViewMode("menu")}
            onPay={handlePay}
            onCallStaff={handleCallStaff}
          />
        ) : (
          <>
            {/* Search & vegetarian menu notice */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <VegIcon />
                Pure Vegetarian Menu
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Paneer, Biryani, Naan, Lassi..."
                  className="h-11 w-full rounded-2xl border border-border bg-surface pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-saffron focus:outline-none focus:ring-2 focus:ring-saffron/20"
                />
              </div>

              {/* Category Chips */}
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedCategory("All")}
                  className={cn(
                    "shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition",
                    selectedCategory === "All"
                      ? "border-saffron bg-saffron/15 text-saffron"
                      : "border-border bg-surface text-zinc-300"
                  )}
                >
                  All ({menuItems.length})
                </button>
                {MENU_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "shrink-0 rounded-xl border px-3.5 py-1.5 text-left transition",
                      selectedCategory === cat
                        ? "border-saffron bg-saffron/15 text-saffron"
                        : "border-border bg-surface text-zinc-300 hover:border-zinc-600"
                    )}
                  >
                    <div className="text-xs font-bold whitespace-nowrap">{cat}</div>
                    <div className="text-[10px] opacity-75 whitespace-nowrap">
                      
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Menu List */}
            <div className="mt-6 space-y-8">
              {loadError ? (
                <div className="rounded-2xl border border-red-500/40 bg-red-950/25 p-6 text-center space-y-3">
                  <p className="text-sm font-bold text-red-300">{loadError}</p>
                  <Button size="sm" variant="secondary" onClick={loadData}>
                    Retry Loading Menu
                  </Button>
                </div>
              ) : groupedItems.size === 0 ? (
                <div className="rounded-2xl border border-border bg-surface py-14 text-center text-sm text-zinc-400">
                  No dishes match your filter.
                </div>
              ) : (
                Array.from(groupedItems.entries()).map(([category, items]) => (
                  <section key={category}>
                    <div className="mb-3 flex items-baseline justify-between border-b border-border/70 pb-2">
                      <h2 className="text-lg font-extrabold text-white">
                        {category}{" "}

                      </h2>
                      <span className="text-xs text-zinc-500">
                        {items.length} dishes
                      </span>
                    </div>

                    <div className="space-y-3">
                      {items.map((item) => {
                        const inCart = cartQtyMap.get(item.id);
                        const outOfStock = !item.is_available || item.stock <= 0;

                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "rounded-2xl border border-border bg-surface p-3.5 transition",
                              outOfStock
                                ? "opacity-55"
                                : "hover:border-saffron/40"
                            )}
                          >
                            <div className="flex gap-3.5">
                              {/* Text Info */}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <VegIcon />
                                  <SpicyIndicator level={item.spicy_level} />
                                  {!outOfStock && item.stock < 5 && (
                                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-400">
                                      Only {item.stock} left
                                    </span>
                                  )}
                                </div>

                                <h3 className="mt-1.5 text-base font-bold text-white">
                                  {item.name}
                                </h3>
                                <p className="mt-0.5 text-base font-extrabold text-saffron">
                                  {formatINR(item.price)}
                                </p>
                                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                                  {item.description}
                                </p>
                              </div>

                              {/* Image + Add Button */}
                              <div className="relative h-28 w-28 shrink-0">
                                <div className="h-24 w-28 overflow-hidden rounded-xl border border-border/80 bg-zinc-900">
                                  <FoodImage src={item.image} alt={item.name} />
                                </div>

                                <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                                  {outOfStock ? (
                                    <span className="inline-flex h-8 items-center rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-[11px] font-bold text-zinc-400 whitespace-nowrap">
                                      Sold Out
                                    </span>
                                  ) : inCart ? (
                                    <div className="flex h-8 items-center gap-1 rounded-xl border border-saffron bg-zinc-950 px-1 shadow-lg shadow-black/50">
                                      <button
                                        onClick={() => updateQty(item.id, -1)}
                                        className="flex h-6 w-6 items-center justify-center rounded-lg text-saffron hover:bg-saffron/20"
                                        aria-label="Remove one"
                                      >
                                        <Minus className="h-3.5 w-3.5" />
                                      </button>
                                      <span className="min-w-[20px] text-center text-xs font-extrabold text-white">
                                        {inCart.qty}
                                      </span>
                                      <button
                                        onClick={() => updateQty(item.id, 1)}
                                        className="flex h-6 w-6 items-center justify-center rounded-lg text-saffron hover:bg-saffron/20"
                                        aria-label="Add one"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => addToCart(item)}
                                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-saffron/70 bg-zinc-950 px-4 text-xs font-extrabold uppercase tracking-wide text-saffron shadow-lg shadow-black/50 transition hover:bg-saffron hover:text-white active:scale-95"
                                    >
                                      ADD
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Quick special note once added */}
                            {inCart && (
                              <div className="mt-3 flex items-center gap-2 rounded-xl border border-border/80 bg-zinc-950/60 px-3 py-1.5">
                                <FileText className="h-3.5 w-3.5 shrink-0 text-saffron/70" />
                                <input
                                  type="text"
                                  value={inCart.note}
                                  onChange={(e) => updateNote(item.id, e.target.value)}
                                  placeholder='Cooking note (e.g. "Less Spicy", "No Onion")'
                                  className="w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </>
        )}
      </main>

      {/* Bottom Sticky Cart Bar */}
      {viewMode === "menu" && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 p-3 backdrop-blur-lg">
          <div className="mx-auto max-w-2xl">
            <Button
              size="lg"
              className="h-14 w-full justify-between rounded-2xl px-5 shadow-2xl shadow-saffron/30"
              onClick={() => setCartOpen(true)}
            >
              <div className="flex items-center gap-3 text-left">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-medium opacity-90">
                    {cartCount} {cartCount === 1 ? "item" : "items"} - incl. GST 5%
                  </div>
                  <div className="text-base font-extrabold leading-tight">
                    {formatINR(cartBill.total)}
                  </div>
                </div>
              </div>
              <span className="text-sm font-extrabold">View Cart</span>
            </Button>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        tableNumber={tableNumber}
        items={cart}
        gstPercent={restaurant?.gst_percent ?? 0}
        submitting={submitting}
        onUpdateQty={updateQty}
        onUpdateNote={updateNote}
        onRemoveItem={removeItem}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );
}
