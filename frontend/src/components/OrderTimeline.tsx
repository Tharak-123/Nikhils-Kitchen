import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Bike, Check, Flame, ShieldCheck, TicketCheck } from "lucide-react";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StageDef {
  title: string;
  subtitle: string;
  kind: "accepted" | "flame" | "seal" | "delivery";
}

const STAGES: StageDef[] = [
  { title: "Order Accepted", subtitle: "Kitchen ticket confirmed", kind: "accepted" },
  { title: "On the Flame / Dum", subtitle: "Slow-cooked fresh to order", kind: "flame" },
  { title: "Quality Check & Sealing", subtitle: "Tamper-proof seal applied", kind: "seal" },
  { title: "Out for Delivery", subtitle: "Rider heading to your door", kind: "delivery" },
];

function stageIndexForStatus(status: OrderStatus): { idx: number; delivered: boolean } {
  switch (status) {
    case "placed":
      return { idx: 0, delivered: false };
    case "accepted":
      return { idx: 0, delivered: false };
    case "preparing":
      return { idx: 1, delivered: false };
    case "ready":
      return { idx: 2, delivered: false };
    case "out_for_delivery":
      return { idx: 3, delivered: false };
    case "delivered":
      return { idx: 3, delivered: true };
    default:
      return { idx: 0, delivered: false };
  }
}

function StageVisual({ kind, active, done }: { kind: StageDef["kind"]; active: boolean; done: boolean }) {
  if (kind === "flame" && active) {
    return (
      <div className="relative flex size-9 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Flame className="size-4" fill="currentColor" />
        <span className="animate-steam-1 absolute -top-2 left-2.5 h-3 w-1 rounded-full bg-orange-400/70 blur-[1px]" />
        <span className="animate-steam-2 absolute -top-2.5 right-2.5 h-3.5 w-1 rounded-full bg-amber-300/70 blur-[1px]" />
      </div>
    );
  }
  if (kind === "seal") {
    return (
      <motion.div
        animate={active ? { scale: [1, 1.12, 1], rotate: [0, -6, 0] } : undefined}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        className={cn(
          "flex size-9 items-center justify-center rounded-full",
          done
            ? "bg-emerald-500/15 text-emerald-500"
            : active
              ? "bg-primary/15 text-primary"
              : "bg-secondary text-muted-foreground",
        )}
      >
        <ShieldCheck className="size-4" />
      </motion.div>
    );
  }
  if (kind === "delivery") {
    return (
      <motion.div
        animate={active ? { x: [0, 4, 0] } : undefined}
        transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
        className={cn(
          "flex size-9 items-center justify-center rounded-full",
          done
            ? "bg-emerald-500/15 text-emerald-500"
            : active
              ? "bg-primary/15 text-primary"
              : "bg-secondary text-muted-foreground",
        )}
      >
        <Bike className="size-4" />
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={active ? { scale: 0.85 } : false}
      animate={active ? { scale: 1 } : undefined}
      className={cn(
        "flex size-9 items-center justify-center rounded-full",
        done
          ? "bg-emerald-500/15 text-emerald-500"
          : active
            ? "bg-primary/15 text-primary"
            : "bg-secondary text-muted-foreground",
      )}
    >
      {done ? <Check className="size-4" /> : <TicketCheck className="size-4" />}
    </motion.div>
  );
}

/** iOS Live Activity Order Tracker with animated visual stages & live ETA countdown. */
export default function OrderTimeline({
  status,
  createdAt,
  etaMinutes = 35,
}: {
  status: OrderStatus;
  createdAt?: string;
  etaMinutes?: number;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (status === "rejected" || status === "cancelled") {
    return (
      <div
        className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        data-testid="order-track-timeline"
      >
        {status === "rejected"
          ? "This order was rejected by the kitchen. Any questions — ping us on WhatsApp."
          : "This order was cancelled. You can place a new one any time."}
      </div>
    );
  }

  const { idx: current, delivered } = stageIndexForStatus(status);
  const progressPct = delivered ? 100 : Math.round(((current + 0.5) / STAGES.length) * 100);

  let remainingLabel = `~${etaMinutes} min`;
  if (delivered) {
    remainingLabel = "Delivered";
  } else if (createdAt) {
    const targetMs = new Date(createdAt).getTime() + etaMinutes * 60_000;
    const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    remainingLabel = diffSec === 0 ? "Arriving now" : `${mins}:${String(secs).padStart(2, "0")}`;
  }

  return (
    <div
      className="space-y-4 rounded-2xl border border-border bg-secondary/35 p-4"
      data-testid="order-track-timeline"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Live Kitchen Activity
          </p>
          <p className="font-heading text-base font-bold text-foreground">
            {delivered ? "Delivered at your door" : status === "placed" ? "Waiting for kitchen confirmation" : STAGES[current].title}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-muted-foreground">{delivered ? "Status" : "Live ETA"}</p>
          <p className="tabular-nums font-mono text-base font-bold text-primary">{remainingLabel}</p>
        </div>
      </div>

      {/* Smooth route progress bar */}
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-border">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
          className={cn(
            "h-full rounded-full",
            delivered ? "bg-emerald-500" : "bg-gradient-to-r from-primary to-orange-400",
          )}
        />
      </div>

      {/* 4 visual stages */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STAGES.map((stage, i) => {
          const done = delivered || i < current;
          const active = !delivered && i === current;
          return (
            <div
              key={stage.title}
              className={cn(
                "flex flex-col gap-2 rounded-xl border p-2.5 transition-colors",
                active
                  ? "border-primary/50 bg-primary/10"
                  : done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-border/60 bg-card/40 opacity-65",
              )}
            >
              <div className="flex items-center justify-between">
                <StageVisual kind={stage.kind} active={active} done={done} />
                <span className="tabular-nums font-mono text-[10px] text-muted-foreground">0{i + 1}</span>
              </div>
              <div>
                <p className="text-xs font-semibold leading-snug text-foreground">{stage.title}</p>
                <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{stage.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
