import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BellRing, Bike, Check, Flame, MapPinCheck, ShieldCheck, TicketCheck } from "lucide-react";
import HiluxSvgVehicle from "@/components/HiluxSvgVehicle";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StageDef {
  title: string;
  subtitle: string;
  kind: "accepted" | "flame" | "seal" | "delivery" | "reached";
}

const STAGES: StageDef[] = [
  { title: "Order Accepted", subtitle: "Kitchen ticket confirmed", kind: "accepted" },
  { title: "On the Flame / Dum", subtitle: "Slow-cooked fresh to order", kind: "flame" },
  { title: "Ready to Dispatch", subtitle: "Tamper-proof seal applied", kind: "seal" },
  { title: "Out for Delivery", subtitle: "Hilux en route to your door", kind: "delivery" },
  { title: "Reached Location", subtitle: "At your doorstep!", kind: "reached" },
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
    case "reached_location":
      return { idx: 4, delivered: false };
    case "delivered":
      return { idx: 4, delivered: true };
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
  if (kind === "reached") {
    return (
      <motion.div
        animate={active ? { scale: [1, 1.16, 1] } : undefined}
        transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        className={cn(
          "flex size-9 items-center justify-center rounded-full",
          done
            ? "bg-emerald-500/15 text-emerald-500"
            : active
              ? "bg-emerald-500/20 text-emerald-400"
              : "bg-secondary text-muted-foreground",
        )}
      >
        {active ? <BellRing className="size-4" /> : <MapPinCheck className="size-4" />}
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

/** iOS Live Activity Order Tracker with animated 5-stage progress, mini Hilux on route bar & live ETA countdown. */
export default function OrderTimeline({
  status,
  createdAt,
  etaMinutes = 35,
  pulseKey = 0,
}: {
  status: OrderStatus;
  createdAt?: string;
  etaMinutes?: number;
  pulseKey?: number;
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
  } else if (status === "reached_location") {
    remainingLabel = "At Door";
  } else if (createdAt) {
    const targetMs = new Date(createdAt).getTime() + etaMinutes * 60_000;
    const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    remainingLabel = diffSec === 0 ? "Arriving now" : `${mins}:${String(secs).padStart(2, "0")}`;
  }

  const showMiniHiluxOnBar = status === "out_for_delivery" || status === "reached_location";

  return (
    <motion.div
      key={pulseKey}
      animate={pulseKey > 0 ? { scale: [1, 1.015, 1] } : undefined}
      transition={{ duration: 0.45 }}
      className="space-y-4 rounded-2xl border border-border bg-secondary/35 p-4"
      data-testid="order-track-timeline"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Live Kitchen Activity
          </p>
          <p className="font-heading text-base font-bold text-foreground">
            {delivered
              ? "Delivered at your door"
              : status === "placed"
                ? "Waiting for kitchen confirmation"
                : STAGES[current].title}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-muted-foreground">{delivered ? "Status" : "Live ETA"}</p>
          <p className="tabular-nums font-mono text-base font-bold text-primary">{remainingLabel}</p>
        </div>
      </div>

      {/* Smooth route progress bar with traveling mini crimson Hilux */}
      <div className="relative pt-4">
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-border">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
            className={cn(
              "h-full rounded-full",
              delivered ? "bg-emerald-500" : "bg-gradient-to-r from-primary via-orange-500 to-amber-400",
            )}
          />
        </div>

        {showMiniHiluxOnBar && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              left: `calc(${Math.min(92, Math.max(10, progressPct))}% - 22px)`,
              y: [0, -2, 0],
            }}
            transition={{
              left: { duration: 0.7, ease: [0.32, 0.72, 0, 1] },
              y: { duration: 0.9, repeat: Infinity, ease: "easeInOut" },
            }}
            data-testid="timeline-mini-hilux"
            className="pointer-events-none absolute -top-2.5 flex items-center"
            style={{ transform: "rotate(-90deg)" }}
          >
            <HiluxSvgVehicle width={24} height={42} showBeams={true} spinningWheels={true} />
          </motion.div>
        )}
      </div>

      {/* 5 visual stages */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
    </motion.div>
  );
}
