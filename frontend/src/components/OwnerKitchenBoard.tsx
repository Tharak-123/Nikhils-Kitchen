import { useMemo } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChefHat,
  Flame,
  PackageCheck,
  Timer,
  XCircle,
} from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { fmtDateTime, inr, PAYMENT_LABELS } from "@/lib/format";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Me, MenuItem, Order, OrderStats, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface OwnerKitchenBoardProps {
  orders: Order[];
  menu: MenuItem[];
  stats?: OrderStats;
  settings?: KitchenSettings;
  partners: Me[];
  onAdvanceStatus: (id: string, status: OrderStatus) => void;
  onAssignRider: (id: string, partnerId: string) => void;
  onToggleSoldOut: (item: MenuItem) => void;
  onToggleBusyMode: (nextBusy: boolean) => void;
}

function PulseRing({
  label,
  value,
  sublabel,
  progress,
  color,
}: {
  label: string;
  value: string;
  sublabel: string;
  progress: number;
  color: string;
}) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0.05, progress));
  const offset = c * (1 - clamped);

  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="relative flex size-16 shrink-0 items-center justify-center">
        <svg className="size-16 -rotate-90" viewBox="0 0 68 68">
          <circle cx="34" cy="34" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
          <motion.circle
            cx="34"
            cy="34"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.75, ease: [0.32, 0.72, 0, 1] }}
          />
        </svg>
        <span className="tabular-nums absolute font-mono text-[11px] font-bold text-foreground">
          {Math.round(clamped * 100)}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="tabular-nums truncate font-mono text-lg font-bold text-foreground">{value}</p>
        <p className="truncate text-[11px] text-muted-foreground">{sublabel}</p>
      </div>
    </div>
  );
}

function nextActionFor(status: OrderStatus): { next: OrderStatus; label: string } | null {
  switch (status) {
    case "placed":
      return { next: "accepted", label: "Accept" };
    case "accepted":
      return { next: "preparing", label: "Start Cooking" };
    case "preparing":
      return { next: "ready", label: "Ready for Rider" };
    case "ready":
      return { next: "out_for_delivery", label: "Dispatch" };
    case "out_for_delivery":
      return { next: "delivered", label: "Delivered" };
    default:
      return null;
  }
}

/** One-Thumb Kitchen Mode: Batch Prep Aggregator, Daily Pulse Rings, Busy/Stock Controls, and Swipe-to-Advance Tickets. */
export default function OwnerKitchenBoard({
  orders,
  menu,
  stats,
  settings,
  partners,
  onAdvanceStatus,
  onAssignRider,
  onToggleSoldOut,
  onToggleBusyMode,
}: OwnerKitchenBoardProps) {
  const kitchenName = settings?.kitchen_name ?? "Nikhil's Cloud Kitchen";
  const busyMode = !!settings?.busy_mode;
  const effectiveEta = (settings?.eta_minutes ?? 35) + (busyMode ? 10 : 0);

  // Batch Prep Aggregator across open kitchen orders
  const batchTotals = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders) {
      if (["placed", "accepted", "preparing", "ready"].includes(order.status)) {
        for (const item of order.items) {
          counts.set(item.name, (counts.get(item.name) ?? 0) + item.qty);
        }
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [orders]);

  // Daily Pulse Ring metrics
  const revenueToday = stats?.revenue_today ?? 0;
  const revenueTarget = settings?.daily_revenue_target ?? 15000;
  const { avgPrepMins, topDishName, topDishCount } = useMemo(() => {
    const deliveredOrReady = orders.filter((o) =>
      ["ready", "out_for_delivery", "delivered"].includes(o.status),
    );
    let prepSum = 0;
    for (const o of deliveredOrReady) {
      const diff = (new Date(o.updated_at).getTime() - new Date(o.created_at).getTime()) / 60_000;
      prepSum += Math.max(5, Math.min(60, diff || 18));
    }
    const avg = deliveredOrReady.length > 0 ? Math.round(prepSum / deliveredOrReady.length) : 22;

    const dishCounts = new Map<string, number>();
    for (const o of orders) {
      if (o.status === "rejected" || o.status === "cancelled") continue;
      for (const it of o.items) {
        dishCounts.set(it.name, (dishCounts.get(it.name) ?? 0) + it.qty);
      }
    }
    const top = Array.from(dishCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    return {
      avgPrepMins: avg,
      topDishName: top?.[0] ?? "Dum Biryani",
      topDishCount: top?.[1] ?? 0,
    };
  }, [orders]);

  const colNew = orders.filter((o) => o.status === "placed" || o.status === "accepted");
  const colCooking = orders.filter((o) => o.status === "preparing");
  const colReady = orders.filter((o) =>
    ["ready", "out_for_delivery", "delivered", "rejected", "cancelled"].includes(o.status),
  );

  const renderTicket = (o: Order) => {
    const action = nextActionFor(o.status);
    const partnerPhone = partners.find((p) => p.user_id === o.partner_id)?.phone;
    const customerWaMsg =
      o.status === "out_for_delivery"
        ? waMessages.outForDelivery(o)
        : o.status === "rejected"
          ? waMessages.rejected(o, kitchenName)
          : waMessages.accepted(o, kitchenName);

    return (
      <motion.div
        key={o.id}
        layout
        drag={action ? "x" : false}
        dragConstraints={{ left: 0, right: 110 }}
        dragElastic={0.18}
        dragSnapToOrigin
        onDragEnd={(_, info) => {
          if (action && info.offset.x > 68) {
            hapticSuccess();
            onAdvanceStatus(o.id, action.next);
          }
        }}
        className="will-change-transform"
      >
        <Card className="border-border bg-card shadow-md">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
            <div>
              <p className="tabular-nums font-mono text-sm font-bold text-primary">#{o.number}</p>
              <p className="text-sm font-semibold text-foreground">{o.customer_name}</p>
              <p className="tabular-nums text-xs text-muted-foreground">{fmtDateTime(o.created_at)}</p>
            </div>
            <StatusBadge status={o.status} />
          </CardHeader>

          <CardContent className="space-y-3 text-xs">
            <ul className="space-y-1.5 text-foreground">
              {o.items.map((it, idx) => (
                <li key={`${it.item_id}-${idx}`} className="flex justify-between gap-2">
                  <span>
                    <span className="tabular-nums font-mono font-semibold text-primary">{it.qty}×</span> {it.name}
                    {it.variant && (
                      <span className="ml-1 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        {it.variant}
                      </span>
                    )}
                    {it.portion && it.portion !== "Regular" && (
                      <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-[10px]">{it.portion}</span>
                    )}
                    {typeof it.spice_level === "number" && (
                      <span className="ml-1 text-[10px] text-orange-400">
                        · Spice {it.spice_level}/3
                      </span>
                    )}
                    {it.addons && it.addons.length > 0 && (
                      <span className="block pl-4 text-[10px] text-muted-foreground">
                        + {it.addons.join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums shrink-0 font-mono text-muted-foreground">
                    {inr(it.price * it.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="border-t border-border pt-2 text-muted-foreground">
              <p className="truncate">📍 {o.address}</p>
              <p className="tabular-nums">
                📞 {o.customer_phone} · {PAYMENT_LABELS[o.payment_method] ?? o.payment_method}
              </p>
              {o.note && <p className="font-medium text-amber-500 dark:text-amber-300">📝 {o.note}</p>}
              <p className="tabular-nums mt-1 font-mono text-sm font-bold text-foreground">
                Total: {inr(o.total)}
              </p>
            </div>

            {!["delivered", "cancelled", "rejected"].includes(o.status) && (
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Assign delivery partner</Label>
                <Select
                  value={o.partner_id ?? ""}
                  onValueChange={(val) => {
                    if (val) {
                      hapticTap(10);
                      onAssignRider(o.id, val);
                    }
                  }}
                >
                  <SelectTrigger className="h-9 w-full bg-secondary/60" data-testid={`admin-assign-rider-${o.id}`}>
                    <SelectValue placeholder={partners.length ? "Select rider…" : "No partners yet (Team tab)"} />
                  </SelectTrigger>
                  <SelectContent>
                    {partners.map((p) => (
                      <SelectItem key={p.user_id} value={p.user_id}>
                        {p.name || p.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* One-Thumb Action Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {action && (
                <Button
                  type="button"
                  size="sm"
                  className="min-h-10 flex-1 gap-1.5 rounded-full font-semibold shadow-sm"
                  onClick={() => {
                    hapticSuccess();
                    onAdvanceStatus(o.id, action.next);
                  }}
                  data-testid={o.status === "placed" ? `admin-accept-order-${o.id}` : `admin-advance-order-${o.id}`}
                >
                  {action.label}
                  <ArrowRight className="size-3.5" />
                </Button>
              )}

              {o.status === "placed" && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="min-h-10 rounded-full"
                  onClick={() => {
                    hapticTap(15);
                    onAdvanceStatus(o.id, "rejected");
                  }}
                >
                  <XCircle className="size-3.5" />
                  Reject
                </Button>
              )}

              <WhatsAppButton
                href={waLink(o.customer_phone, customerWaMsg)}
                testid={`admin-whatsapp-customer-${o.id}`}
                className="min-h-9 rounded-full"
              >
                Customer
              </WhatsAppButton>

              {partnerPhone && (
                <WhatsAppButton
                  href={waLink(partnerPhone, waMessages.partnerDispatch(o, kitchenName))}
                  testid={`admin-whatsapp-rider-${o.id}`}
                  className="min-h-9 rounded-full"
                >
                  Rider
                </WhatsAppButton>
              )}
            </div>

            {action && (
              <p className="text-center text-[10px] text-muted-foreground">
                Swipe card right or tap {action.label}
              </p>
            )}
          </CardContent>
        </Card>
      </motion.div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Daily Pulse Rings */}
      <div className="grid gap-4 sm:grid-cols-3" data-testid="daily-pulse-rings">
        <PulseRing
          label="Revenue today"
          value={inr(revenueToday)}
          sublabel={`Target ${inr(revenueTarget)}`}
          progress={revenueTarget > 0 ? revenueToday / revenueTarget : 0.1}
          color="#DC2626"
        />
        <PulseRing
          label="Avg prep tempo"
          value={`${avgPrepMins} min`}
          sublabel={`Kitchen ETA ~${effectiveEta} min`}
          progress={Math.max(0.2, 1 - avgPrepMins / 45)}
          color="#10B981"
        />
        <PulseRing
          label="Top seller today"
          value={topDishName}
          sublabel={`${topDishCount} portions ordered`}
          progress={Math.min(1, Math.max(0.25, topDishCount / 15))}
          color="#F59E0B"
        />
      </div>

      {/* Rush-Hour Busy Mode + Batch Prep Aggregator */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="border-border bg-card">
          <CardContent className="flex flex-col gap-3 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Timer className="size-4 text-amber-500" />
                  Busy Mode (+10 min prep)
                </p>
                <p className="text-xs text-muted-foreground">
                  Updates customer ETAs globally to ~{effectiveEta} min
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={busyMode ? "default" : "outline"}
                onClick={() => {
                  hapticTap(12);
                  onToggleBusyMode(!busyMode);
                }}
                data-testid="busy-mode-toggle"
                className={cn(
                  "min-h-10 rounded-full px-4 font-semibold",
                  busyMode && "bg-amber-500 text-black hover:bg-amber-400",
                )}
              >
                {busyMode ? "Busy ON (+10m)" : "Normal Pace"}
              </Button>
            </div>

            {/* 1-tap Sold Out chips */}
            <div className="space-y-1.5 border-t border-border pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1-Tap Stock Toggle
              </p>
              <div className="flex flex-wrap gap-1.5">
                {menu.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      hapticTap(10);
                      onToggleSoldOut(item);
                    }}
                    data-testid={`quick-stock-toggle-${item.id}`}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                      item.is_available
                        ? "border-border bg-secondary/60 text-foreground hover:border-primary/50"
                        : "border-destructive/40 bg-destructive/15 text-destructive line-through",
                    )}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Batch Prep Aggregator */}
        <Card className="border-border bg-card">
          <CardContent className="flex h-full flex-col justify-between gap-3 pt-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Flame className="size-4 text-primary" />
                Batch Prep Aggregator
              </p>
              <span className="tabular-nums font-mono text-xs text-muted-foreground">
                {batchTotals.reduce((s, [, q]) => s + q, 0)} active portions
              </span>
            </div>

            {batchTotals.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No active dishes in the prep queue right now.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2" data-testid="batch-prep-aggregator">
                {batchTotals.map(([name, qty]) => (
                  <div
                    key={name}
                    className="inline-flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm"
                  >
                    <span className="tabular-nums font-mono font-bold text-primary">{qty}×</span>
                    <span className="font-medium text-foreground">{name}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3-Column Swipe-to-Advance Order Pipeline */}
      <div className="grid gap-5 lg:grid-cols-3">
        {[
          { title: "New", icon: ChefHat, list: colNew },
          { title: "Cooking", icon: Flame, list: colCooking },
          { title: "Ready for Rider & Closed", icon: PackageCheck, list: colReady },
        ].map((col) => (
          <div key={col.title} className="space-y-3 rounded-[24px] border border-border bg-secondary/25 p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-foreground">
                <col.icon className="size-4 text-primary" />
                {col.title}
              </h2>
              <span className="tabular-nums rounded-full bg-card px-2.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                {col.list.length}
              </span>
            </div>
            {col.list.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-10 text-center text-xs text-muted-foreground">
                <Check className="size-5 opacity-40" />
                <span>Queue clear</span>
              </div>
            ) : (
              <div className="space-y-3">{col.list.map(renderTicket)}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
