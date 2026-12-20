"use client";

import { Minus, Plus, ShoppingBag, Trash2, X, FileText, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VegIcon } from "@/components/shared/veg-icon";
import { calculateBill, formatINR } from "@/lib/utils";
import type { CartItem } from "@/types/database";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  tableNumber: number;
  items: CartItem[];
  gstPercent: number;
  submitting: boolean;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onUpdateNote: (menuItemId: string, note: string) => void;
  onRemoveItem: (menuItemId: string) => void;
  onPlaceOrder: () => void;
}

export function CartDrawer({
  open,
  onClose,
  tableNumber,
  items,
  gstPercent,
  submitting,
  onUpdateQty,
  onUpdateNote,
  onRemoveItem,
  onPlaceOrder,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.menuItem.price * item.qty,
    0
  );
  const bill = calculateBill(subtotal, gstPercent);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Your Order - Table {tableNumber}
              </h2>
              <p className="text-xs text-zinc-400">
                {items.reduce((s, i) => s + i.qty, 0)} items in cart
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-elevated text-zinc-400 hover:text-white"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="py-12 text-center text-zinc-400">
              Your cart is empty. Add delicious dishes from the menu!
            </div>
          ) : (
            items.map(({ menuItem, qty, note }) => (
              <div
                key={menuItem.id}
                className="rounded-2xl border border-border bg-surface-elevated p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <VegIcon />
                      <h3 className="truncate text-sm font-semibold text-white">
                        {menuItem.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {formatINR(menuItem.price)} each
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-1 rounded-xl border border-saffron/40 bg-saffron/10 p-0.5">
                      <button
                        onClick={() => onUpdateQty(menuItem.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-saffron hover:bg-saffron/20"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[24px] text-center text-sm font-bold text-white">
                        {qty}
                      </span>
                      <button
                        onClick={() => onUpdateQty(menuItem.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-saffron hover:bg-saffron/20"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {formatINR(menuItem.price * qty)}
                      </span>
                      <button
                        onClick={() => onRemoveItem(menuItem.id)}
                        className="text-zinc-500 hover:text-red-400"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Special note */}
                <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-border/80 bg-zinc-950/60 px-3 py-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => onUpdateNote(menuItem.id, e.target.value)}
                    placeholder='Special note (e.g. "Less Spicy", "Jain")'
                    className="w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>
            ))
          )}

          {/* Bill Breakdown */}
          {items.length > 0 && (
            <div className="mt-4 rounded-2xl border border-border bg-zinc-950/70 p-4 space-y-2 text-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Bill Summary
              </div>
              <div className="flex justify-between text-zinc-300">
                <span>Item Subtotal</span>
                <span>{formatINR(bill.subtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-400 text-xs">
                <span>CGST ({gstPercent / 2}%)</span>
                <span>{formatINR(bill.cgst)}</span>
              </div>
              <div className="flex justify-between text-zinc-400 text-xs">
                <span>SGST ({gstPercent / 2}%)</span>
                <span>{formatINR(bill.sgst)}</span>
              </div>
              <div className="flex justify-between text-zinc-300">
                <span>Total GST ({gstPercent}%)</span>
                <span>{formatINR(bill.gstAmount)}</span>
              </div>
              <div className="border-t border-dashed border-border pt-2.5 flex justify-between text-base font-extrabold text-white">
                <span>Grand Total</span>
                <span className="text-saffron">{formatINR(bill.total)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Place Order CTA */}
        {items.length > 0 && (
          <div className="border-t border-border bg-surface px-5 py-4">
            <Button
              size="lg"
              className="w-full justify-between px-5"
              onClick={onPlaceOrder}
              disabled={submitting}
            >
              <span>
                {submitting ? "Placing Order..." : "Place Order"}
              </span>
              <span className="flex items-center gap-1.5 font-extrabold">
                {formatINR(bill.total)}
                <ArrowRight className="h-4 w-4" />
              </span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
