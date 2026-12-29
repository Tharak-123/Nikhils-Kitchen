import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Award, MapPin, PackageCheck, TrendingUp, Wallet } from "lucide-react";
import { inr } from "@/lib/format";
import type { RiderPayoutSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

function RollingRupees({ amount }: { amount: number }) {
  const [display, setDisplay] = useState(amount);

  useEffect(() => {
    const start = display;
    const target = amount;
    if (Math.abs(target - start) < 0.01) return;
    const t0 = performance.now();
    const dur = 520;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + (target - start) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [amount]); // eslint-disable-line react-hooks/exhaustive-deps

  return <span className="tabular-nums font-mono">{inr(display)}</span>;
}

/**
 * iOS Fitness-style Earnings & Payout Meter for the Delivery Agent Portal.
 * Strictly shows only net rider payouts & trip stats.
 */
export default function PayoutMeterCard({ summary }: { summary: RiderPayoutSummary }) {
  const progress = Math.min(1, Math.max(0.06, summary.today_net_earnings / Math.max(1, summary.daily_target)));
  const r = 42;
  const c = 2 * Math.PI * r;
  const maxBar = Math.max(120, ...summary.weekly_bars.map((b) => b.amount));

  return (
    <div
      className="space-y-4 rounded-[26px] border border-white/15 bg-card/75 p-5 shadow-2xl backdrop-blur-xl"
      data-testid="rider-payout-meter"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Circular Animated Arc Gauge */}
        <div className="flex items-center gap-4">
          <div className="relative flex size-24 shrink-0 items-center justify-center">
            <svg className="size-24 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
                className="text-white/10"
              />
              <motion.circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="url(#payoutArcGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={c}
                initial={{ strokeDashoffset: c }}
                animate={{ strokeDashoffset: c * (1 - progress) }}
                transition={{ duration: 0.75, ease: [0.32, 0.72, 0, 1] }}
              />
              <defs>
                <linearGradient id="payoutArcGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute flex flex-col items-center leading-none">
              <span className="tabular-nums font-mono text-sm font-black text-emerald-400">
                {Math.round(progress * 100)}%
              </span>
              <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                Daily Goal
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Today&apos;s Net Payout</p>
            <p className="text-3xl font-black tracking-tight text-foreground" data-testid="rider-net-earnings">
              <RollingRupees amount={summary.today_net_earnings} />
            </p>
            <p className="tabular-nums text-[11px] text-muted-foreground">
              Daily target: {inr(summary.daily_target)} · {summary.lifetime_completed_orders} lifetime trips
            </p>
          </div>
        </div>

        {summary.loyalty_bonus_earned > 0 && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300">
            <Award className="size-4 text-amber-400" />
            <span>Loyalty Milestone Bonus: {inr(summary.loyalty_bonus_earned)}</span>
          </div>
        )}
      </div>

      {/* Live 4-pill Breakdown */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-secondary/40 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <PackageCheck className="size-3.5 text-primary" />
            Completed
          </p>
          <p className="tabular-nums mt-1 font-mono text-lg font-bold text-foreground" data-testid="rider-completed-count">
            {summary.today_completed_orders}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-secondary/40 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Wallet className="size-3.5 text-emerald-400" />
            Net Earnings
          </p>
          <p className="tabular-nums mt-1 font-mono text-lg font-bold text-emerald-400">
            {inr(summary.today_net_earnings)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-secondary/40 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <TrendingUp className="size-3.5 text-amber-400" />
            Avg / Order
          </p>
          <p className="tabular-nums mt-1 font-mono text-lg font-bold text-foreground">
            {inr(summary.avg_payout_per_order)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-secondary/40 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <MapPin className="size-3.5 text-sky-400" />
            Distance
          </p>
          <p className="tabular-nums mt-1 font-mono text-lg font-bold text-foreground">
            {summary.today_distance_km.toFixed(1)} km
          </p>
        </div>
      </div>

      {/* Weekly Mini Bar Chart (Mon-Sun) */}
      <div className="rounded-2xl border border-white/10 bg-secondary/30 p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>Weekly Earnings (Mon – Sun)</span>
          <span className="tabular-nums font-mono text-emerald-400">
            {inr(summary.weekly_bars.reduce((s, b) => s + b.amount, 0))} week total
          </span>
        </div>
        <div className="grid h-20 grid-cols-7 items-end gap-2 pt-2" data-testid="rider-weekly-chart">
          {summary.weekly_bars.map((bar) => {
            const pct = bar.amount > 0 ? Math.max(14, Math.round((bar.amount / maxBar) * 100)) : 8;
            return (
              <div key={bar.day} className="flex h-full flex-col items-center justify-end gap-1">
                <span className="tabular-nums font-mono text-[9px] text-muted-foreground">
                  {bar.amount > 0 ? `₹${Math.round(bar.amount)}` : ""}
                </span>
                <motion.div
                  initial={{ height: "6%" }}
                  animate={{ height: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  className={cn(
                    "w-full max-w-7 rounded-t-lg",
                    bar.amount > 0
                      ? "bg-gradient-to-t from-emerald-600/85 to-emerald-400"
                      : "bg-white/10",
                  )}
                />
                <span className="text-[10px] font-medium text-muted-foreground">{bar.day}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
