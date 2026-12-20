"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  HandPlatter,
  QrCode,
  Smartphone,
  Banknote,
  Sparkles,
  PlusCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatINR, formatTime, shortOrderId } from "@/lib/utils";
import type { Order, OrderStatus, PaymentMethod, Restaurant } from "@/types/database";

interface OrderTrackerProps {
  order: Order;
  restaurant: Restaurant;
  tableNumber: number;
  onOrderMore: () => void;
  onPay: (method: PaymentMethod) => Promise<void>;
  onCallStaff: () => void;
}

const STEPS: {
  key: OrderStatus;
  label: string;

  icon: typeof Clock;
}[] = [
  { key: "new", label: "Order Received", icon: Clock },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "ready", label: "Ready", icon: Sparkles },
  { key: "served", label: "Served", icon: HandPlatter },
];

export function OrderTracker({
  order,
  restaurant,
  tableNumber,
  onOrderMore,
  onPay,
  onCallStaff,
}: OrderTrackerProps) {
  const [showPayment, setShowPayment] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("upi");
  const [paying, setPaying] = useState(false);

  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === order.status)
  );
  const progressPercent = ((activeIdx + 1) / STEPS.length) * 100;

  async function handleConfirmPayment() {
    setPaying(true);
    try {
      await onPay(selectedMethod);
      setShowPayment(false);
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Live Status Header Card */}
      <div className="rounded-3xl border border-saffron/30 bg-gradient-to-br from-surface via-surface to-orange-950/25 p-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="default">Live Tracking</Badge>
              <span className="text-xs font-semibold text-zinc-400">
                {shortOrderId(order.id)} - Table {tableNumber}
              </span>
            </div>
            <h2 className="mt-2.5 text-2xl font-extrabold text-white">
              {STEPS[activeIdx].label}
            </h2>
            <p className="text-sm text-saffron">
               - Ordered at {formatTime(order.created_at)}
            </p>
          </div>

          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Total Bill
            </div>
            <div className="text-2xl font-extrabold text-white">
              {formatINR(order.total)}
            </div>
            {order.payment_method === "cash" &&
              order.payment_status === "pending" && (
                <Badge variant="warning" className="mt-1">
                  Cash Requested
                </Badge>
              )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-saffron via-amber-400 to-emerald-400 transition-all duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-4 gap-2">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const done = idx < activeIdx;
              const current = idx === activeIdx;
              return (
                <div
                  key={step.key}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all",
                      done
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-400"
                        : current
                          ? "border-saffron bg-saffron text-white shadow-lg shadow-saffron/40 scale-105"
                          : "border-zinc-700 bg-zinc-900 text-zinc-500"
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-2 text-[11px] font-bold leading-tight",
                      done || current ? "text-white" : "text-zinc-500"
                    )}
                  >
                    {step.label}
                  </span>

                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ordered Items Summary */}
      <div className="rounded-2xl border border-border bg-surface p-5">
        <h3 className="text-sm font-bold text-white">
          Order Summary 
        </h3>
        <div className="mt-3 divide-y divide-border/70">
          {(order.order_items || []).map((item) => (
            <div key={item.id} className="flex items-start justify-between py-2.5">
              <div>
                <div className="text-sm font-semibold text-zinc-100">
                  {item.qty}x {item.item_name}
                </div>
                {item.note && (
                  <div className="mt-0.5 text-xs text-amber-300">
                    Note: {item.note}
                  </div>
                )}
              </div>
              <span className="text-sm font-semibold text-zinc-200">
                {formatINR(item.unit_price * item.qty)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
          <div className="flex justify-between text-zinc-400">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>GST ({restaurant.gst_percent}%)</span>
            <span>{formatINR(order.gst_amount)}</span>
          </div>
          <div className="flex justify-between text-base font-extrabold text-white pt-1">
            <span>Total</span>
            <span className="text-saffron">{formatINR(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Button
          size="lg"
          variant="secondary"
          onClick={onOrderMore}
          className="w-full"
        >
          <PlusCircle className="h-4 w-4 text-saffron" />
          Add More Items 
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={onCallStaff}
          className="w-full"
        >
          Call Staff 
        </Button>
      </div>

      <Button
        size="lg"
        variant="success"
        onClick={() => setShowPayment(true)}
        className="w-full py-4 text-base font-extrabold"
      >
        <CreditCard className="h-5 w-5" />
        Pay Now -   ({formatINR(order.total)})
      </Button>

      {/* Payment Modal */}
      {showPayment && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="w-full max-w-md animate-slide-up rounded-t-3xl border border-border bg-surface p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Choose Payment Method
                </h3>
                <p className="text-xs text-zinc-400">
                     
                </p>
              </div>
              <button
                onClick={() => setShowPayment(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {[
                {
                  id: "upi" as PaymentMethod,
                  title: "UPI (GPay / PhonePe / Paytm)",
                  sub: restaurant.upi_id,
                  icon: Smartphone,
                },
                {
                  id: "card" as PaymentMethod,
                  title: "Credit / Debit Card",
                  sub: "Visa, Mastercard, RuPay",
                  icon: CreditCard,
                },
                {
                  id: "cash" as PaymentMethod,
                  title: "Cash at Counter",
                  sub: "Staff will collect payment at your table",
                  icon: Banknote,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = selectedMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedMethod(opt.id)}
                    className={cn(
                      "flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition",
                      active
                        ? "border-saffron bg-saffron/10"
                        : "border-border bg-surface-elevated hover:border-zinc-600"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        active
                          ? "bg-saffron text-white"
                          : "bg-zinc-900 text-zinc-400"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white">
                        {opt.title}
                      </div>
                      <div className="truncate text-xs text-zinc-400">
                        {opt.sub}
                      </div>
                    </div>
                    <div
                      className={cn(
                        "h-5 w-5 rounded-full border-2",
                        active
                          ? "border-saffron bg-saffron"
                          : "border-zinc-600"
                      )}
                    />
                  </button>
                );
              })}
            </div>

            {selectedMethod === "upi" && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <QrCode className="h-10 w-10 shrink-0 text-emerald-400" />
                <div className="text-xs text-emerald-200">
                  Instant UPI confirmation to{" "}
                  <span className="font-bold">{restaurant.upi_id}</span>.
                  Demo mode auto-verifies on click.
                </div>
              </div>
            )}

            <Button
              size="lg"
              variant="success"
              className="mt-5 w-full"
              disabled={paying}
              onClick={handleConfirmPayment}
            >
              {paying
                ? "Processing..."
                : selectedMethod === "cash"
                  ? `Request Cash Bill - ${formatINR(order.total)}`
                  : `Confirm Paid - ${formatINR(order.total)}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
