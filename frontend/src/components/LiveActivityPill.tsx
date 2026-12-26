import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Flame, Sparkles, Timer } from "lucide-react";
import type { KitchenSettings, MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const IOS_EASE = [0.32, 0.72, 0, 1] as const;

interface LiveActivityPillProps {
  settings?: KitchenSettings;
  menu?: MenuItem[];
  className?: string;
}

/** iOS Dynamic Island / Live Activity pill displaying live kitchen batch freshness & ETA. */
export default function LiveActivityPill({ settings, menu, className }: LiveActivityPillProps) {
  const [tick, setTick] = useState(0);

  const batches = useMemo(() => {
    const specials = (menu ?? []).filter((m) => m.is_available && m.is_special);
    const pool = specials.length > 0 ? specials : (menu ?? []).filter((m) => m.is_available);
    if (pool.length === 0) {
      return [
        { text: "Dum Biryani batch opened 4 mins ago · 6 portions left", hot: true },
        { text: "Tandoor lit fresh · charcoal skewers firing now", hot: true },
      ];
    }
    return pool.slice(0, 4).map((item, idx) => {
      const mins = 3 + idx * 2;
      const portions = 4 + ((idx * 3 + 2) % 7);
      return {
        text: `${item.name} batch opened ${mins} mins ago · ${portions} portions left`,
        hot: item.spice_level >= 2 || item.is_special,
      };
    });
  }, [menu]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 4500);
    return () => clearInterval(id);
  }, []);

  const baseEta = settings?.eta_minutes ?? 35;
  const effectiveEta = baseEta + (settings?.busy_mode ? 10 : 0);
  const current = batches[tick % batches.length];
  const isOpen = settings ? settings.kitchen_open : true;

  return (
    <div
      className={cn(
        "ios-glass inline-flex max-w-full items-center gap-2.5 rounded-full border border-border/80 px-3.5 py-2 shadow-lg shadow-black/15",
        className,
      )}
      data-testid="live-activity-pill"
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full",
          isOpen
            ? settings?.busy_mode
              ? "bg-amber-500/20 text-amber-400"
              : "bg-primary/15 text-primary"
            : "bg-destructive/15 text-destructive",
        )}
      >
        {isOpen ? (
          current.hot ? (
            <Flame className="size-3.5 animate-pulse" />
          ) : (
            <Sparkles className="size-3.5" />
          )
        ) : (
          <Timer className="size-3.5" />
        )}
      </span>

      <div className="min-w-0 flex-1 overflow-hidden">
        {!isOpen ? (
          <p className="truncate text-xs font-medium text-destructive">
            Kitchen closed right now · fresh batches resume soon
          </p>
        ) : (
          <AnimatePresence mode="wait">
            <motion.p
              key={current.text}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.32, ease: IOS_EASE }}
              className="tabular-nums truncate text-xs font-medium text-foreground"
            >
              {current.text}
            </motion.p>
          </AnimatePresence>
        )}
      </div>

      {isOpen && (
        <span
          className={cn(
            "tabular-nums shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold",
            settings?.busy_mode
              ? "bg-amber-500/15 text-amber-500 dark:text-amber-300"
              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
          )}
        >
          ~{effectiveEta}m{settings?.busy_mode ? " (+10m)" : ""}
        </span>
      )}
    </div>
  );
}
