import Link from "next/link";
import {
  LayoutDashboard,
  ArrowRight,
  MapPin,
  Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
// import { ConnectionPill } from "@/components/shared/connection-pill";

const APPS = [
  {
    href: "/dashboard",
    title: "Owner Dashboard",

    desc: "KPI analytics, 7-day sales chart, top 5 items, menu management, stock alerts, QR code manager, WhatsApp alerts, plus embedded Kitchen Display and Staff/Waiter app.",
    badge: "/dashboard",
    icon: LayoutDashboard,
    accent: "from-amber-500/20 to-zinc-900/60 border-amber-500/30 hover:border-amber-400",
    iconColor: "text-amber-400",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen hero-glow">
      <div className="mx-auto max-w-6xl px-5 py-8 md:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-6">
          <BrandMark size="lg" subtitle="Alkapuri Main Road, Vadodara, Gujarat" />
          {/* <ConnectionPill /> */}
        </header>

        <section className="mt-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-saffron/30 bg-saffron/10 px-3 py-1 text-xs font-semibold text-saffron">
            <Sparkles className="h-3.5 w-3.5" />
            Owner-managed Restaurant Operations
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            Smart Dining for{" "}
            <span className="bg-gradient-to-r from-saffron to-amber-400 bg-clip-text text-transparent">
              Smart Order Restaurant
            </span>
          </h1>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-zinc-400 md:text-base">
            <MapPin className="h-4 w-4 text-saffron" />
            Vadodara, Gujarat - 12 Tables - Real-time Supabase Kitchen & Dashboard
          </p>
        </section>

        <section className="mt-10 grid gap-5 md:grid-cols-2">
          {APPS.map((app) => {
            const Icon = app.icon;
            return (
              <Link
                key={app.href}
                href={app.href}
                className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${app.accent}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-950/70 ring-1 ring-white/10 ${app.iconColor}`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="rounded-full border border-white/10 bg-zinc-950/70 px-3 py-1 text-[11px] font-semibold text-zinc-300">
                      {app.badge}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-bold text-white">{app.title}</h2>

                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                    {app.desc}
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-white">
                  Open App
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </section>

        <section className="mt-10 rounded-2xl border border-border bg-surface/80 p-6">
          <h3 className="text-base font-bold text-white">Select Your Table</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Choose your table to browse the menu and place an order.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {Array.from({ length: 12 }, (_, index) => index + 1).map((tableNumber) => (
              <Link
                key={tableNumber}
                href={`/table/${tableNumber}`}
                className="flex min-h-12 items-center justify-center rounded-xl border border-border bg-surface-elevated text-sm font-semibold text-zinc-200 transition-colors hover:border-saffron hover:text-saffron"
              >
                Table {tableNumber}
              </Link>
            ))}
          </div>
        </section>

        <footer className="mt-8 text-center text-xs text-zinc-500">
          Owner login: <span className="text-zinc-300">owner@gmail.com</span> /{" "}
          <span className="text-zinc-300">password</span> - Staff PIN:{" "}
          <span className="text-zinc-300">1234</span>
        </footer>
      </div>
    </main>
  );
}
