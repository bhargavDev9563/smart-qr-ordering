"use client";

import { useState } from "react";
import { CheckCheck, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatINR, formatTime, shortOrderId } from "@/lib/utils";
import type { Order } from "@/types/database";

export function WhatsAppPanel({
  orders,
  todaySales,
  todayOrdersCount,
  avgPrepMins,
  topItemName,
}: {
  orders: Order[];
  todaySales: number;
  todayOrdersCount: number;
  avgPrepMins: number;
  topItemName: string;
}) {
  const [eodSent, setEodSent] = useState(false);

  const recentMessages = orders.slice(0, 6).map((o) => ({
    id: o.id,
    time: formatTime(o.created_at),
    text: `New Order on Table ${o.table_number ?? "?"} - ${formatINR(o.total)} (${shortOrderId(o.id)} - ${o.status.toUpperCase()})`,
  }));

  const eodSummary = ` *Smart Order Restaurant - End of Day Summary*
 Vadodara, Gujarat
 ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}

 Total Sales: *${formatINR(todaySales)}*
 Total Orders: *${todayOrdersCount}*
 Avg Prep Time: *${avgPrepMins} mins*
 Top Selling: *${topItemName}*

_Sent automatically via QR Ordering System_`;

  function handleSendEod() {
    setEodSent(true);
    toast.success("WhatsApp End-of-Day summary dispatched! (Mock Preview)");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Live Notification Feed */}
      <div className="rounded-2xl border border-emerald-500/30 bg-[#0B141A] p-5">
        <div className="flex items-center gap-2.5 border-b border-emerald-900/60 pb-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              WhatsApp Live Alerts (Mock Panel)
            </h3>
            <p className="text-[11px] text-emerald-400">
               Owner Mobile Connected - Instant Order Pings
            </p>
          </div>
        </div>

        <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {recentMessages.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No order notifications yet.
            </p>
          ) : (
            recentMessages.map((msg) => (
              <div
                key={msg.id}
                className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-[#005C4B] px-3.5 py-2.5 text-sm text-white shadow"
              >
                <p className="font-medium leading-snug">{msg.text}</p>
                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-emerald-200/80">
                  {msg.time}
                  <CheckCheck className="h-3.5 w-3.5 text-sky-300" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* End of Day Summary */}
      <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between">
        <div>
          <h3 className="text-base font-bold text-white">
            End of Day Summary 
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Preview the nightly WhatsApp report sent to the owner at closing.
          </p>

          <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-emerald-500/25 bg-[#0B141A] p-4 font-sans text-xs leading-relaxed text-zinc-100">
            {eodSummary}
          </pre>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <Button variant="success" className="flex-1" onClick={handleSendEod}>
            <Send className="h-4 w-4" />
            {eodSent ? "Sent Again to WhatsApp" : "Send EOD Summary"}
          </Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(eodSummary)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
          >
            Open WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
