import {
  DEMO_MENU_ITEMS,
  DEMO_RESTAURANT,
  createDemoOrders,
  createDemoStaffCalls,
  createDemoTables,
} from "@/lib/demo-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { calculateBill } from "@/lib/utils";
import type {
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Restaurant,
  RestaurantTable,
  StaffCall,
  TableStatus,
} from "@/types/database";

// =============================================================================
// LOCAL FALLBACK STORE (used ONLY when Supabase env vars are not set yet)
// Syncs across open browser tabs using BroadcastChannel + storage events!
// =============================================================================
const STORAGE_KEY = "sk_restaurant_demo_state_v1";
const CHANNEL_NAME = "sk_restaurant_realtime_v1";

interface LocalState {
  restaurant: Restaurant;
  tables: RestaurantTable[];
  menuItems: MenuItem[];
  orders: Order[];
  staffCalls: StaffCall[];
}

type ChangeType = "orders" | "tables" | "menu_items" | "staff_calls";

let bc: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!bc) {
    bc = new BroadcastChannel(CHANNEL_NAME);
  }
  return bc;
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID()) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readLocalState(): LocalState {
  if (typeof window === "undefined") {
    return {
      restaurant: DEMO_RESTAURANT,
      tables: createDemoTables(),
      menuItems: DEMO_MENU_ITEMS,
      orders: createDemoOrders(),
      staffCalls: createDemoStaffCalls(),
    };
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const state = JSON.parse(raw) as LocalState;
      state.menuItems = state.menuItems.filter((item) => item.is_veg !== false);
      state.menuItems.forEach((item) => {
        item.is_veg = true;
      });
      return state;
    } catch {
      // reset if corrupted
    }
  }
  const initial: LocalState = {
    restaurant: DEMO_RESTAURANT,
    tables: createDemoTables(),
    menuItems: DEMO_MENU_ITEMS,
    orders: createDemoOrders(),
    staffCalls: createDemoStaffCalls(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalState(state: LocalState, changed: ChangeType, payload?: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const message = { changed, payload, ts: Date.now() };
  getChannel()?.postMessage(message);
  window.dispatchEvent(new CustomEvent(CHANNEL_NAME, { detail: message }));
}

export function resetDemoState() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  const fresh = readLocalState();
  writeLocalState(fresh, "orders");
  writeLocalState(fresh, "tables");
  writeLocalState(fresh, "menu_items");
  writeLocalState(fresh, "staff_calls");
}

// =============================================================================
// DATA READERS
// =============================================================================

export async function fetchRestaurant(): Promise<Restaurant> {
  const sb = getSupabaseClient();
  if (!sb) return readLocalState().restaurant;

  const { data, error } = await sb.from("restaurants").select("*").limit(1).single();
  if (error || !data) return DEMO_RESTAURANT;
  return {
    ...data,
    gst_percent: Number(data.gst_percent ?? 5),
  } as Restaurant;
}

function deriveTableStatus(
  tableId: string,
  tableNumber: number,
  orders: Order[]
): TableStatus {
  const tableOrders = orders.filter(
    (o) =>
      (o.table_id === tableId || o.table_number === tableNumber) &&
      o.payment_status === "pending"
  );
  if (tableOrders.length === 0) return "free";
  const allServed = tableOrders.every((o) => o.status === "served");
  return allServed ? "bill_pending" : "occupied";
}

export async function fetchTables(): Promise<RestaurantTable[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    const reconciled = state.tables
      .map((t) => ({
        ...t,
        status: deriveTableStatus(t.id, t.table_number, state.orders),
      }))
      .sort((a, b) => a.table_number - b.table_number);
    // Persist reconciliation so stale localStorage doesn't keep wrong statuses.
    const prev = JSON.stringify(state.tables.map((t) => ({ id: t.id, status: t.status })));
    const next = JSON.stringify(reconciled.map((t) => ({ id: t.id, status: t.status })));
    if (prev !== next) {
      state.tables = state.tables.map((t) => {
        const r = reconciled.find((x) => x.id === t.id);
        return r ? { ...t, status: r.status } : t;
      });
      writeLocalState(state, "tables", { event: "RECONCILE" });
    }
    return reconciled;
  }

  const { data, error } = await sb
    .from("tables")
    .select("*")
    .order("table_number", { ascending: true });
  if (error) throw error;
  const tables = (data || []) as RestaurantTable[];

  // Also reconcile using orders as source of truth (handles drift from missed updates).
  const { data: orderRows, error: ordersError } = await sb
    .from("orders")
    .select("id, table_id, status, payment_status, tables(table_number)")
    .eq("payment_status", "pending");
  if (ordersError || !orderRows) return tables;

  const pendingOrders: Order[] = (orderRows as any[]).map((row) => ({
    id: row.id,
    table_id: row.table_id,
    status: row.status,
    payment_status: row.payment_status,
    table_number: (row.tables as any)?.table_number,
    subtotal: 0,
    gst_amount: 0,
    total: 0,
    payment_method: null,
    created_at: "",
  }));

  return tables.map((t) => ({
    ...t,
    status: deriveTableStatus(t.id, t.table_number, pendingOrders),
  }));
}

export async function fetchTableByNumber(
  tableNumber: number
): Promise<RestaurantTable | null> {
  const sb = getSupabaseClient();
  if (!sb) {
    return (
      readLocalState().tables.find((t) => t.table_number === tableNumber) || null
    );
  }

  const { data, error } = await sb
    .from("tables")
    .select("*")
    .eq("table_number", tableNumber)
    .maybeSingle();
  if (error) throw error;
  return data as RestaurantTable | null;
}

export async function fetchMenuItems(): Promise<MenuItem[]> {
  const sb = getSupabaseClient();
  if (!sb) return readLocalState().menuItems;

  const { data, error } = await sb
    .from("menu_items")
    .select("*")
    .eq("is_veg", true)
    .order("category", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return (data || []).map((item) => ({
    ...item,
    is_veg: true,
    price: Number(item.price),
    spicy_level: Number(item.spicy_level ?? 1),
    stock: Number(item.stock ?? 0),
  })) as MenuItem[];
}

export async function fetchOrders(): Promise<Order[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    const tableMap = new Map(state.tables.map((t) => [t.id, t.table_number]));
    return [...state.orders]
      .map((o) => ({
        ...o,
        table_number: o.table_number ?? tableMap.get(o.table_id),
      }))
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }

  const { data, error } = await sb
    .from("orders")
    .select("*, tables(table_number), order_items(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (data || []).map((row: Record<string, unknown>) => {
    const relTable = row.tables as { table_number?: number } | null;
    return {
      ...row,
      subtotal: Number(row.subtotal ?? 0),
      gst_amount: Number(row.gst_amount ?? 0),
      total: Number(row.total ?? 0),
      table_number: relTable?.table_number,
      order_items: (row.order_items as Order["order_items"]) || [],
    } as Order;
  });
}

export async function fetchStaffCalls(): Promise<StaffCall[]> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    const tableMap = new Map(state.tables.map((t) => [t.id, t.table_number]));
    return state.staffCalls
      .filter((c) => c.status === "open")
      .map((c) => ({ ...c, table_number: c.table_number ?? tableMap.get(c.table_id) }))
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }

  const { data, error } = await sb
    .from("staff_calls")
    .select("*, tables(table_number)")
    .eq("status", "open")
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (data || []).map((row: Record<string, unknown>) => {
    const relTable = row.tables as { table_number?: number } | null;
    return {
      ...row,
      table_number: relTable?.table_number,
    } as StaffCall;
  });
}

// =============================================================================
// ORDER MUTATIONS
// =============================================================================

export interface CreateOrderInput {
  tableId: string;
  tableNumber: number;
  items: {
    menuItemId: string;
    name: string;
    price: number;
    qty: number;
    note: string;
  }[];
  gstPercent?: number;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const subtotal = input.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const bill = calculateBill(subtotal, input.gstPercent ?? 5);
  const sb = getSupabaseClient();

  if (!sb) {
    const state = readLocalState();
    const orderId = `ord-${makeUuid().slice(0, 8)}`;
    const newOrder: Order = {
      id: orderId,
      restaurant_id: state.restaurant.id,
      table_id: input.tableId,
      table_number: input.tableNumber,
      status: "new",
      subtotal: bill.subtotal,
      gst_amount: bill.gstAmount,
      total: bill.total,
      payment_method: null,
      payment_status: "pending",
      created_at: new Date().toISOString(),
      order_items: input.items.map((it, idx) => ({
        id: `oi-${makeUuid().slice(0, 6)}-${idx}`,
        order_id: orderId,
        menu_item_id: it.menuItemId,
        item_name: it.name,
        unit_price: it.price,
        qty: it.qty,
        note: it.note,
      })),
    };

    state.orders.unshift(newOrder);
    state.tables = state.tables.map((t) =>
      t.id === input.tableId ? { ...t, status: "occupied" } : t
    );
    state.menuItems = state.menuItems.map((m) => {
      const ordered = input.items.find((i) => i.menuItemId === m.id);
      if (!ordered) return m;
      const nextStock = Math.max(0, m.stock - ordered.qty);
      return {
        ...m,
        stock: nextStock,
        is_available: nextStock === 0 ? false : m.is_available,
      };
    });

    writeLocalState(state, "orders", { event: "INSERT", order: newOrder });
    return newOrder;
  }

  const { data: restaurantRow } = await sb
    .from("restaurants")
    .select("id")
    .limit(1)
    .maybeSingle();

  const { data: insertedOrder, error: orderError } = await sb
    .from("orders")
    .insert({
      restaurant_id: restaurantRow?.id ?? null,
      table_id: input.tableId,
      status: "new",
      subtotal: bill.subtotal,
      gst_amount: bill.gstAmount,
      total: bill.total,
      payment_status: "pending",
    })
    .select()
    .single();
  if (orderError || !insertedOrder) throw orderError;

  const orderItemsPayload = input.items.map((it) => ({
    order_id: insertedOrder.id,
    menu_item_id: it.menuItemId,
    item_name: it.name,
    unit_price: it.price,
    qty: it.qty,
    note: it.note,
  }));

  const { data: insertedItems, error: itemsError } = await sb
    .from("order_items")
    .insert(orderItemsPayload)
    .select();
  if (itemsError) throw itemsError;

  // Update table status to occupied
  await sb.from("tables").update({ status: "occupied" }).eq("id", input.tableId);

  // Decrement stock safely for each ordered item
  await Promise.all(
    input.items.map((it) =>
      sb.rpc("decrement_item_stock", {
        p_item_id: it.menuItemId,
        p_qty: it.qty,
      })
    )
  );

  return {
    ...insertedOrder,
    subtotal: Number(insertedOrder.subtotal),
    gst_amount: Number(insertedOrder.gst_amount),
    total: Number(insertedOrder.total),
    table_number: input.tableNumber,
    order_items: insertedItems || [],
  } as Order;
}

export async function addExtraItemToOrder(
  orderId: string,
  item: MenuItem,
  qty: number,
  note: string,
  gstPercent = 5
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.orders = state.orders.map((o) => {
      if (o.id !== orderId) return o;
      const newOrderItem = {
        id: `oi-${makeUuid().slice(0, 8)}`,
        order_id: orderId,
        menu_item_id: item.id,
        item_name: item.name,
        unit_price: item.price,
        qty,
        note,
      };
      const nextItems = [...(o.order_items || []), newOrderItem];
      const nextSubtotal = nextItems.reduce(
        (sum, it) => sum + it.unit_price * it.qty,
        0
      );
      const bill = calculateBill(nextSubtotal, gstPercent);
      return {
        ...o,
        status: o.status === "served" ? "new" : o.status,
        order_items: nextItems,
        subtotal: bill.subtotal,
        gst_amount: bill.gstAmount,
        total: bill.total,
      };
    });
    state.menuItems = state.menuItems.map((m) =>
      m.id === item.id ? { ...m, stock: Math.max(0, m.stock - qty) } : m
    );
    writeLocalState(state, "orders", { event: "UPDATE", orderId });
    return;
  }

  const { error: insertError } = await sb.from("order_items").insert({
    order_id: orderId,
    menu_item_id: item.id,
    item_name: item.name,
    unit_price: item.price,
    qty,
    note,
  });
  if (insertError) throw insertError;

  const { data: items } = await sb
    .from("order_items")
    .select("unit_price, qty")
    .eq("order_id", orderId);

  const subtotal = (items || []).reduce(
    (sum, r) => sum + Number(r.unit_price) * Number(r.qty),
    0
  );
  const bill = calculateBill(subtotal, gstPercent);

  await sb
    .from("orders")
    .update({
      subtotal: bill.subtotal,
      gst_amount: bill.gstAmount,
      total: bill.total,
    })
    .eq("id", orderId);

  await sb.rpc("decrement_item_stock", { p_item_id: item.id, p_qty: qty });
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const now = new Date().toISOString();
  const patch: Record<string, string> = { status };
  if (status === "preparing") patch.preparing_at = now;
  if (status === "ready") patch.ready_at = now;
  if (status === "served") patch.served_at = now;

  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.orders = state.orders.map((o) =>
      o.id === orderId ? { ...o, ...patch } : o
    );
    // Keep table status in sync with actual pending orders.
    const target = state.orders.find((o) => o.id === orderId);
    if (target) {
      state.tables = state.tables.map((t) => {
        if (t.id !== target.table_id && t.table_number !== target.table_number) return t;
        return { ...t, status: deriveTableStatus(t.id, t.table_number, state.orders) };
      });
    }
    writeLocalState(state, "orders", { event: "UPDATE", orderId, status });
    return;
  }

  const { data: updated, error } = await sb
    .from("orders")
    .update(patch)
    .eq("id", orderId)
    .select("id, table_id, status, payment_status, tables(table_number)")
    .single();
  if (error) throw error;

  // Reconcile the table status from pending orders (source of truth).
  if (updated) {
    const tableId = (updated as any).table_id as string;
    const tableNumber = (updated as any).tables?.table_number as number | undefined;
    const { data: pending } = await sb
      .from("orders")
      .select("id, table_id, status, payment_status, tables(table_number)")
      .eq("table_id", tableId)
      .eq("payment_status", "pending");
    const pendingOrders: Order[] = (pending || []).map((row: any) => ({
      id: row.id,
      table_id: row.table_id,
      status: row.status,
      payment_status: row.payment_status,
      table_number: row.tables?.table_number ?? tableNumber,
      subtotal: 0, gst_amount: 0, total: 0, payment_method: null, created_at: "",
    }));
    const nextStatus = deriveTableStatus(tableId, tableNumber ?? 0, pendingOrders);
    await sb.from("tables").update({ status: nextStatus }).eq("id", tableId);
  }
}

export async function recordCustomerPayment(
  orderId: string,
  tableId: string,
  method: PaymentMethod
): Promise<void> {
  const now = new Date().toISOString();
  const isCash = method === "cash";
  const paymentStatus = isCash ? "pending" : "paid";
  const nextTableStatus: TableStatus = isCash ? "bill_pending" : "free";

  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.orders = state.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            payment_method: method,
            payment_status: paymentStatus,
            paid_at: isCash ? o.paid_at : now,
          }
        : o
    );
    state.tables = state.tables.map((t) =>
      t.id === tableId ? { ...t, status: nextTableStatus } : t
    );
    writeLocalState(state, "orders", { event: "PAYMENT", orderId });
    return;
  }

  const { error } = await sb
    .from("orders")
    .update({
      payment_method: method,
      payment_status: paymentStatus,
      ...(isCash ? {} : { paid_at: now }),
    })
    .eq("id", orderId);
  if (error) throw error;

  await sb.from("tables").update({ status: nextTableStatus }).eq("id", tableId);
}

export async function collectTablePayment(
  tableId: string,
  method: PaymentMethod
): Promise<void> {
  const now = new Date().toISOString();
  const sb = getSupabaseClient();

  if (!sb) {
    const state = readLocalState();
    state.orders = state.orders.map((o) =>
      o.table_id === tableId && o.payment_status === "pending"
        ? {
            ...o,
            payment_method: method,
            payment_status: "paid",
            status: "served",
            served_at: o.served_at || now,
            paid_at: now,
          }
        : o
    );
    state.tables = state.tables.map((t) =>
      t.id === tableId ? { ...t, status: "free" } : t
    );
    writeLocalState(state, "orders", { event: "PAID", tableId });
    return;
  }

  const { error } = await sb
    .from("orders")
    .update({
      payment_method: method,
      payment_status: "paid",
      status: "served",
      paid_at: now,
    })
    .eq("table_id", tableId)
    .eq("payment_status", "pending");
  if (error) throw error;

  await sb.from("tables").update({ status: "free" }).eq("id", tableId);
}

export async function updateTableStatus(
  tableId: string,
  status: TableStatus
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.tables = state.tables.map((t) =>
      t.id === tableId ? { ...t, status } : t
    );
    writeLocalState(state, "tables", { tableId, status });
    return;
  }
  const { error } = await sb.from("tables").update({ status }).eq("id", tableId);
  if (error) throw error;
}

// =============================================================================
// STAFF CALLS
// =============================================================================

export async function createStaffCall(
  tableId: string,
  tableNumber: number,
  reason = "Customer requested assistance"
): Promise<StaffCall> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    const call: StaffCall = {
      id: `sc-${makeUuid().slice(0, 8)}`,
      table_id: tableId,
      table_number: tableNumber,
      reason,
      status: "open",
      created_at: new Date().toISOString(),
    };
    state.staffCalls.unshift(call);
    writeLocalState(state, "staff_calls", { event: "INSERT", call });
    return call;
  }

  const { data, error } = await sb
    .from("staff_calls")
    .insert({ table_id: tableId, reason, status: "open" })
    .select()
    .single();
  if (error) throw error;
  return { ...data, table_number: tableNumber } as StaffCall;
}

export async function dismissStaffCall(callId: string): Promise<void> {
  const now = new Date().toISOString();
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.staffCalls = state.staffCalls.map((c) =>
      c.id === callId ? { ...c, status: "dismissed", resolved_at: now } : c
    );
    writeLocalState(state, "staff_calls", { event: "DISMISS", callId });
    return;
  }

  const { error } = await sb
    .from("staff_calls")
    .update({ status: "dismissed", resolved_at: now })
    .eq("id", callId);
  if (error) throw error;
}

// =============================================================================
// MENU CRUD (Owner Dashboard)
// =============================================================================

export type MenuItemInput = Omit<
  MenuItem,
  "id" | "created_at" | "restaurant_id" | "is_veg"
>;

export async function createMenuItem(input: MenuItemInput): Promise<MenuItem> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    const created: MenuItem = {
      ...input,
      is_veg: true,
      id: `m-${makeUuid().slice(0, 8)}`,
      restaurant_id: state.restaurant.id,
      created_at: new Date().toISOString(),
    };
    state.menuItems.unshift(created);
    writeLocalState(state, "menu_items", { event: "INSERT", item: created });
    return created;
  }

  const { data: rest } = await sb
    .from("restaurants")
    .select("id")
    .limit(1)
    .maybeSingle();

  const { data, error } = await sb
    .from("menu_items")
    .insert({ ...input, is_veg: true, restaurant_id: rest?.id ?? null })
    .select()
    .single();
  if (error) throw error;
  return {
    ...data,
    is_veg: true,
    price: Number(data.price),
    spicy_level: Number(data.spicy_level ?? 1),
    stock: Number(data.stock ?? 0),
  } as MenuItem;
}

export async function updateMenuItem(
  id: string,
  patch: Partial<MenuItemInput>
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.menuItems = state.menuItems.map((m) =>
      m.id === id ? { ...m, ...patch, is_veg: true } : m
    );
    writeLocalState(state, "menu_items", { event: "UPDATE", id });
    return;
  }

  const { error } = await sb
    .from("menu_items")
    .update({ ...patch, is_veg: true })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteMenuItem(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) {
    const state = readLocalState();
    state.menuItems = state.menuItems.filter((m) => m.id !== id);
    writeLocalState(state, "menu_items", { event: "DELETE", id });
    return;
  }

  const { error } = await sb.from("menu_items").delete().eq("id", id);
  if (error) throw error;
}

// =============================================================================
// REALTIME SUBSCRIPTION HELPER
// =============================================================================

export interface RealtimeHandlers {
  onOrdersChange?: (event?: string) => void;
  onTablesChange?: () => void;
  onMenuChange?: () => void;
  onStaffCallsChange?: (event?: string) => void;
}

export function subscribeToRestaurantEvents(handlers: RealtimeHandlers): () => void {
  const sb = getSupabaseClient();

  if (!sb) {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as { changed?: ChangeType; payload?: { event?: string } };
      if (!data?.changed) return;
      if (data.changed === "orders") handlers.onOrdersChange?.(data.payload?.event);
      if (data.changed === "tables") handlers.onTablesChange?.();
      if (data.changed === "menu_items") handlers.onMenuChange?.();
      if (data.changed === "staff_calls")
        handlers.onStaffCallsChange?.(data.payload?.event);
    };

    const onLocal = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as {
        changed?: ChangeType;
        payload?: { event?: string };
      };
      if (!detail?.changed) return;
      if (detail.changed === "orders") handlers.onOrdersChange?.(detail.payload?.event);
      if (detail.changed === "tables") handlers.onTablesChange?.();
      if (detail.changed === "menu_items") handlers.onMenuChange?.();
      if (detail.changed === "staff_calls")
        handlers.onStaffCallsChange?.(detail.payload?.event);
    };

    const channel = getChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener(CHANNEL_NAME, onLocal);

    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener(CHANNEL_NAME, onLocal);
    };
  }

  const rtChannel = sb
    .channel(`shree-krishna-rt-${Math.random().toString(36).slice(2, 7)}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
(payload) => handlers.onOrdersChange?.(payload.eventType)
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "order_items" },
() => handlers.onOrdersChange?.("ITEMS_UPDATE")
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tables" },
() => handlers.onTablesChange?.()
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "menu_items" },
() => handlers.onMenuChange?.()
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "staff_calls" },
      (payload) => handlers.onStaffCallsChange?.(payload.eventType)
    )
    .subscribe();

  return () => {
    sb.removeChannel(rtChannel);
  };
}

export { isSupabaseConfigured };
