import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpicyIndicatorProps {
  level: number;
  className?: string;
}

const LABELS = ["Mild", "Light", "Medium", "Spicy"];

export function SpicyIndicator({ level, className }: SpicyIndicatorProps) {
  const safe = Math.max(0, Math.min(3, Math.round(level)));
  if (safe === 0) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300",
          className
        )}
      >
        Mild
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full bg-orange-500/10 px-2 py-0.5 text-[11px] font-medium text-orange-300",
        className
      )}
      title={`Spice Level: ${LABELS[safe]}`}
    >
      {Array.from({ length: safe }).map((_, idx) => (
        <Flame
          key={idx}
          className={cn(
            "h-3 w-3",
            safe === 3 ? "fill-red-500 text-red-500" : "fill-orange-400 text-orange-400"
          )}
        />
      ))}
      <span className="ml-0.5">{LABELS[safe]}</span>
    </span>
  );
}
