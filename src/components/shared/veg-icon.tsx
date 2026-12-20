import { cn } from "@/lib/utils";

interface VegIconProps {
  className?: string;
  showLabel?: boolean;
}

export function VegIcon({ className, showLabel }: VegIconProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "inline-flex h-4 w-4 items-center justify-center rounded-[3px] border-[1.5px] border-emerald-500 bg-zinc-950/80"
        )}
        title="Vegetarian"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      {showLabel && <span className="text-xs font-medium text-emerald-400">Veg</span>}
    </span>
  );
}
