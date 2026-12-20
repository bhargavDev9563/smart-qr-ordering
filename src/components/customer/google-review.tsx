"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, Star, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR, shortOrderId } from "@/lib/utils";
import type { Order, Restaurant } from "@/types/database";

interface GoogleReviewProps {
  order: Order;
  restaurant: Restaurant;
  tableNumber: number;
  onBackToMenu: () => void;
}

export function GoogleReview({
  order,
  restaurant,
  tableNumber,
  onBackToMenu,
}: GoogleReviewProps) {
  const [rating, setRating] = useState(5);
  const [submitted, setSubmitted] = useState(false);

  const reviewUrl =
    restaurant.google_review_url ||
    "https://g.page/r/shree-krishna-restaurant-vadodara/review";

  return (
    <div className="mx-auto max-w-md space-y-5 py-4 animate-fade-in">
      <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/50 to-surface p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-white">
          Payment Successful!
        </h2>
        <p className="mt-1 text-sm text-emerald-300">
          Thank you for dining with us.
        </p>

        <div className="mt-5 rounded-2xl border border-border bg-zinc-950/60 p-4 text-left text-sm space-y-1.5">
          <div className="flex justify-between text-zinc-400">
            <span>Receipt</span>
            <span className="font-semibold text-zinc-200">
              {shortOrderId(order.id)} - Table {tableNumber}
            </span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Payment Method</span>
            <span className="uppercase font-semibold text-zinc-200">
              {order.payment_method || "UPI"}
            </span>
          </div>
          <div className="flex justify-between text-base font-extrabold text-white pt-1.5 border-t border-border">
            <span>Amount Paid</span>
            <span className="text-emerald-400">{formatINR(order.total)}</span>
          </div>
        </div>
      </div>

      {/* 1-Tap Google Review Card */}
      <div className="rounded-3xl border border-saffron/35 bg-surface p-6 text-center">
        <div className="text-xs font-bold uppercase tracking-wider text-saffron">
          Rate Us on Google
        </div>
        <h3 className="mt-2 text-xl font-bold text-white">
          How was your meal at {restaurant.name}?
        </h3>
        <p className="mt-1 text-xs text-zinc-400">
          Your feedback helps us improve.
        </p>

        <div className="mt-5 flex items-center justify-center gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => {
                setRating(star);
                setSubmitted(true);
              }}
              className="rounded-xl p-1.5 transition-transform hover:scale-110 active:scale-95"
              aria-label={`Rate ${star} stars`}
            >
              <Star
                className={
                  star <= rating
                    ? "h-9 w-9 fill-amber-400 text-amber-400"
                    : "h-9 w-9 text-zinc-600"
                }
              />
            </button>
          ))}
        </div>

        {submitted && (
          <p className="mt-3 text-xs font-medium text-emerald-400">
            Thank you for rating us {rating}/5 stars! Tap below to post on Google.
          </p>
        )}

        <a
          href={reviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron to-orange-500 px-6 text-sm font-bold text-white shadow-lg shadow-saffron/25 transition hover:from-saffron-600 hover:to-orange-600"
        >
          Rate {rating} stars on Google Reviews
          <ExternalLink className="h-4 w-4" />
        </a>

        <Button
          variant="ghost"
          size="sm"
          onClick={onBackToMenu}
          className="mt-3 w-full text-zinc-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Back to Menu
        </Button>
      </div>
    </div>
  );
}
