import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  size = "md",
  subtitle = "Vadodara, Gujarat",
  className,
}: BrandMarkProps) {
  const box =
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "sm"
        ? "h-8 w-8 rounded-lg"
        : "h-10 w-10 rounded-xl";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          box,
          "flex shrink-0 items-center justify-center bg-gradient-to-br from-saffron via-orange-500 to-zomato shadow-lg shadow-saffron/25"
        )}
      >
        <Flame className={cn(size === "lg" ? "h-6 w-6" : "h-5 w-5", "text-white fill-white/25")} />
      </div>
      <div className="min-w-0">
        <div
          className={cn(
            "truncate font-extrabold tracking-tight text-white",
            size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-base"
          )}
        >
          Smart Order{" "}
          <span className="text-saffron font-semibold">Restaurant</span>
        </div>
        {subtitle && (
          <div className="truncate text-[11px] font-medium text-zinc-400">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
