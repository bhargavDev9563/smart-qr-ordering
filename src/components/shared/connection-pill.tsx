"use client";

import { Database, Radio } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export function ConnectionPill() {
  if (isSupabaseConfigured) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
        <Radio className="h-3 w-3 animate-pulse" />
        Live Supabase
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
      title="Set NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to connect Supabase"
    >
      <Database className="h-3 w-3" />
      Local Demo Mode
    </span>
  );
}
