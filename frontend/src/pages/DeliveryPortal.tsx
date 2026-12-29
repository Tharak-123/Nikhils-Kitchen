import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bike,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FlaskConical,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import MilestoneCelebrationModal from "@/components/MilestoneCelebrationModal";
import NavigationHeader from "@/components/NavigationHeader";
import PayoutMeterCard from "@/components/PayoutMeterCard";
import { usePortalIntro } from "@/components/PortalIntroController";
import SlideToOrder from "@/components/SlideToOrder";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  PARTNER_PROFILE_STORAGE_KEY,
  type RedactedPartnerProfile,
} from "@/pages/DeliveryRegister";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import {
  BRAND_NAME,
  CALL_DEVELOPER_DISPLAY,
  CALL_DEVELOPER_TEL,
  KITCHEN_LOCATION_URL,
} from "@/lib/brand";
import { computeTripEarnings } from "@/lib/deliveryPricing";
import { publishDeliverySync, clearDeliverySync } from "@/lib/deliverySync";
import { fmtDateTime, inr, PAYMENT_LABELS } from "@/lib/format";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import {
  playCustomerStatusChime,
  playDeliveredSound,
  playRiderPreparingLoop,
  playRiderReadyPickupChime,
  useSoundMuted,
} from "@/lib/soundEffects";
import { useMe } from "@/lib/useMe";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Order, OrderStatus, RiderPayoutSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const ISSUE_PRESETS = [
  "Delay at Kitchen",
  "Customer Not Answering",
  "Traffic Delay",
] as const;

const CONFETTI_PIECES = [
  { dx: -95, dy: -88, color: "#EF4444", rot: -140 },
  { dx: 95, dy: -82, color: "#F59E0B", rot: 140 },
  { dx: -115, dy: 18, color: "#10B981", rot: -90 },
  { dx: 115, dy: 24, color: "#38BDF8", rot: 120 },
  { dx: -54, dy: -112, color: "#FBBF24", rot: 75 },
  { dx: 58, dy: -108, color: "#F97316", rot: -85 },
  { dx: -68, dy: 72, color: "#A78BFA", rot: 155 },
  { dx: 72, dy: 68, color: "#34D399", rot: -160 },
  { dx: 0, dy: -120, color: "#FB7185", rot: 180 },
  { dx: 6, dy: 96, color: "#FDE047", rot: -110 },
];

const DEMO_SAMPLE_ORDER: Order = {
  id: "demo-nck-1042",
  number: 1042,
  user_id: "demo-customer",
  customer_name: "Ananya Sharma",
  customer_phone: "9876543210",
  whatsapp_number: "919876543210",
  address: "Flat 304, Oakridge Residency, Near Metro Pillar 14, Mydukur Rd",
  note: "Ring bell twice · Extra Mirchi Ka Salan",
  items: [
    { item_id: "1", name: "Chicken Dum Biryani", price: 199, qty: 2, is_veg: false, variant: "Full" },
    { item_id: "2", name: "Paneer Butter Masala", price: 199, qty: 1, is_veg: true },
  ],
  subtotal: 597,
  discount: 0,
  delivery_fee: 37,
  delivery_distance_km: 3.2,
  rider_net_payout: 35,
  platform_fee: 10,
  total: 644,
  payment_method: "upi",
  payment_app: "paytm",
  utr: "PAYTM43612894",
  payment_status: "paid",
  status: "ready",
  partner_id: "demo-rider",
  partner_name: "Raju Rider",
  partner_phone: "9876500001",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const SAMPLE_DISTANCES = [1.4, 1.8, 2.3, 2.7, 3.2, 1.6, 2.9, 3.5, 1.9, 2.4];

interface QaMeterDelta {
  orders: number;
  net: number;
  km: number;
  bonusEarned: number;
  grossCollected: number;
  poolHeld: number;
  weeklyByDay: Record<string, number>;
}

const EMPTY_QA_DELTA: QaMeterDelta = {
  orders: 0,
  net: 0,
  km: 0,
  bonusEarned: 0,
  grossCollected: 0,
  poolHeld: 0,
  weeklyByDay: {},
};

function PrepCountdownRing({ createdAt, etaMinutes = 25 }: { createdAt: string; etaMinutes?: number }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const totalSec = etaMinutes * 60;
  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const remSec = Math.max(0, totalSec - elapsedSec);
  const mins = Math.floor(remSec / 60);
  const secs = remSec % 60;
  const progress = Math.min(1, Math.max(0.08, remSec / totalSec));
  const r = 20;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative flex size-13 shrink-0 items-center justify-center" title="Prep & delivery target timer">
      <svg className="size-13 -rotate-90" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-white/10" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
        />
      </svg>
      <span className="tabular-nums absolute font-mono text-[10px] font-bold text-foreground">
        {mins}:{String(secs).padStart(2, "0")}
      </span>
    </div>
  );
}

export default function DeliveryPortal() {
  const { mode, devAuthEnabled, isLoaded, isSignedIn, devSignIn } = useAppAuth();
  const { replayCurrentIntro } = usePortalIntro();
  const { role, isLoading: meLoading } = useMe();
  const qc = useQueryClient();
  const [soundMuted, toggleSoundMuted] = useSoundMuted();

  const [dutyOnline, setDutyOnline] = useState(true);
  const [isOnlineNet, setIsOnlineNet] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [qaOpen, setQaOpen] = useState(true);
  const [demoOrder, setDemoOrder] = useState<Order | null>(null);
  const [issueSheetOrder, setIssueSheetOrder] = useState<Order | null>(null);
  const [proofOtp, setProofOtp] = useState<Record<string, string>>({});
  const [proofPhoto, setProofPhoto] = useState<Record<string, string>>({});
  const [showConfetti, setShowConfetti] = useState(false);
  const [milestoneModalBonus, setMilestoneModalBonus] = useState<number | null>(null);
  const [qaDelta, setQaDelta] = useState<QaMeterDelta>(EMPTY_QA_DELTA);
  const prevStatusesRef = useRef<Record<string, OrderStatus>>({});

  const partnerProfile = useMemo<RedactedPartnerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(PARTNER_PROFILE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as RedactedPartnerProfile) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const on = () => setIsOnlineNet(true);
    const off = () => setIsOnlineNet(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const canDeliver = role === "partner" || role === "admin";

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const { data: orders, isPending } = useQuery({
    queryKey: ["delivery-orders"],
    queryFn: () => apiGet<Order[]>("/delivery/orders"),
    enabled: canDeliver && dutyOnline,
    refetchInterval: dutyOnline ? 5000 : false,
  });

  const { data: payoutSummary } = useQuery({
    queryKey: ["delivery-payout-summary"],
    queryFn: () => apiGet<RiderPayoutSummary>("/delivery/payout-summary"),
    enabled: canDeliver,
    refetchInterval: 8000,
  });

  // Automatically trigger catchy Rider audio chimes whenever an order enters preparing / ready / delivered
  useEffect(() => {
    const list = orders ?? [];
    for (const o of list) {
      const prev = prevStatusesRef.current[o.id];
      prevStatusesRef.current[o.id] = o.status;
      if (prev && prev !== o.status) {
        if (o.status === "preparing") {
          playRiderPreparingLoop();
          toast.info(`Order #${o.number}: Food getting ready in kitchen!`);
        } else if (o.status === "ready") {
          playRiderReadyPickupChime();
          toast.success(`Order #${o.number}: Ready to Pickup!`);
        } else if (o.status === "delivered") {
          playDeliveredSound();
        }
      }
    }
  }, [orders]);

  const advanceStatus = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) =>
      apiPatch<Order>(`/orders/${orderId}/status`, { status }),
    onSuccess: (updated) => {
      hapticSuccess();
      if (updated.status === "delivered") {
        playDeliveredSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 1400);
        const earned = updated.rider_net_payout ?? 23;
        toast.success(`Order #${updated.number} completed! ${inr(earned)} added to earnings.`);
        if (updated.milestone_bonus_unlocked && updated.milestone_bonus_unlocked > 0) {
          setTimeout(() => {
            playRiderReadyPickupChime();
            setMilestoneModalBonus(updated.milestone_bonus_unlocked ?? 200);
          }, 450);
        }
      } else {
        playCustomerStatusChime(updated.status);
        toast.success(`Order #${updated.number} → ${updated.status.replace(/_/g, " ")}`);
      }
      publishDeliverySync({ status: updated.status, partnerName: updated.partner_name ?? undefined });
      void qc.invalidateQueries({ queryKey: ["delivery-orders"] });
      void qc.invalidateQueries({ queryKey: ["delivery-payout-summary"] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => {
      const detail = e instanceof ApiError ? (e.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Could not update delivery status");
    },
  });

  const sendIssue = useMutation({
    mutationFn: ({ orderId, issue }: { orderId: string; issue: string }) =>
      apiPatch<Order>(`/orders/${orderId}/issue`, { issue }),
    onSuccess: (updated, vars) => {
      toast.success(`Customer alerted: ${vars.issue}`);
      publishDeliverySync({ issueNote: vars.issue, issueAt: Date.now() });
      setIssueSheetOrder(null);
      void qc.invalidateQueries({ queryKey: ["delivery-orders"] });
      void qc.invalidateQueries({ queryKey: ["order", updated.id] });
    },
    onError: (_e, vars) => {
      publishDeliverySync({ issueNote: vars.issue, issueAt: Date.now() });
      toast.success(`Sent status alert: ${vars.issue}`);
      setIssueSheetOrder(null);
    },
  });

  const recordCompletedSimOrders = (countToAdd: number, distances: number[]) => {
    setQaDelta((prev) => {
      const baseOrders = payoutSummary?.lifetime_completed_orders ?? 0;
      const beforeTotal = baseOrders + prev.orders;
      const afterTotal = beforeTotal + countToAdd;

      let addedNet = 0;
      let addedGross = 0;
      let addedKm = 0;
      for (let i = 0; i < countToAdd; i++) {
        const d = distances[i % distances.length];
        const net = computeTripEarnings(d);
        addedNet += net;
        addedGross += net + 2;
        addedKm += d;
      }

      const prevPool = prev.poolHeld + countToAdd * 2;
      let nextBonusEarned = prev.bonusEarned;
      let nextPool = prevPool;
      let triggeredMilestone: number | null = null;

      if (Math.floor(beforeTotal / 100) < Math.floor(afterTotal / 100)) {
        triggeredMilestone = Math.max(200, prevPool);
        nextBonusEarned += triggeredMilestone;
        addedNet += triggeredMilestone;
        nextPool = Math.max(0, prevPool - triggeredMilestone);
      }

      const todayAbbr = new Date().toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3);
      const nextWeekly = {
        ...prev.weeklyByDay,
        [todayAbbr]: Math.round((prev.weeklyByDay[todayAbbr] ?? 0) + addedNet),
      };

      try {
        localStorage.setItem(
          "nk_qa_admin_pool_v1",
          JSON.stringify({
            partner_id: partnerProfile?.phone || "demo-rider",
            partner_name: partnerProfile?.fullName || "Raju Rider",
            partner_phone: partnerProfile?.phone || "9876500001",
            lifetime_completed_orders: afterTotal,
            milestone_cycle_progress: afterTotal % 100,
            gross_delivery_fees: Math.round(prev.grossCollected + addedGross),
            net_paid_to_rider: Math.round(prev.net + addedNet),
            silent_reserve_balance: nextPool,
            loyalty_bonuses_awarded: nextBonusEarned,
          }),
        );
      } catch {
        // ignore
      }

      if (triggeredMilestone) {
        setTimeout(() => {
          playRiderReadyPickupChime();
          playDeliveredSound();
          setMilestoneModalBonus(triggeredMilestone);
        }, 250);
      }

      return {
        orders: prev.orders + countToAdd,
        net: Math.round((prev.net + addedNet) * 100) / 100,
        km: Math.round((prev.km + addedKm) * 10) / 10,
        bonusEarned: nextBonusEarned,
        grossCollected: prev.grossCollected + addedGross,
        poolHeld: nextPool,
        weeklyByDay: nextWeekly,
      };
    });
  };

  const triggerSimulatedStatus = (simStage: "preparing" | "ready" | "out_for_delivery" | "reached_location" | "delivered") => {
    hapticSuccess();
    const mapped: OrderStatus = simStage;
    const base = demoOrder ?? { ...DEMO_SAMPLE_ORDER, created_at: new Date().toISOString() };
    const nextOrder: Order = { ...base, status: mapped, updated_at: new Date().toISOString() };
    setDemoOrder(nextOrder);

    if (simStage === "preparing") {
      playRiderPreparingLoop();
      toast.info("Simulating PREPARING · Rider & Customer chime played");
    } else if (simStage === "ready") {
      playRiderReadyPickupChime();
      toast.success("Simulating READY TO PICKUP · Urgent pickup chime played");
    } else if (simStage === "out_for_delivery") {
      playCustomerStatusChime("out_for_delivery");
      toast.info("Simulating OUT FOR DELIVERY · Mini Hilux synced to Customer tracker");
    } else if (simStage === "reached_location") {
      playCustomerStatusChime("reached_location");
      toast.info("Simulating REACHED LOCATION · Doorbell chime played");
    } else if (simStage === "delivered") {
      playDeliveredSound();
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 1400);
      recordCompletedSimOrders(1, [base.delivery_distance_km ?? 3.2]);
      toast.success(`Simulating DELIVERED · ${inr(base.rider_net_payout ?? 35)} earned!`);
    }

    publishDeliverySync({ status: mapped, partnerName: partnerProfile?.fullName || "Raju Rider" });
  };

  const handleSliderAdvance = (order: Order, nextStatus: OrderStatus) => {
    if (order.id === DEMO_SAMPLE_ORDER.id) {
      triggerSimulatedStatus(
        nextStatus as "preparing" | "ready" | "out_for_delivery" | "reached_location" | "delivered",
      );
      return;
    }
    advanceStatus.mutate({ orderId: order.id, status: nextStatus });
  };

  const handleProofPhoto = (orderId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofPhoto((p) => ({ ...p, [orderId]: file.name }));
    toast.success(`Proof photo attached (${file.name})`);
  };

  const mergedSummary: RiderPayoutSummary = useMemo(() => {
    const base = payoutSummary ?? {
      today_completed_orders: 0,
      today_net_earnings: 0,
      avg_payout_per_order: 0,
      today_distance_km: 0,
      daily_target: 600,
      lifetime_completed_orders: 0,
      loyalty_bonus_earned: 0,
      weekly_bars: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
        day,
        amount: 0,
      })),
    };
    const totalOrders = base.today_completed_orders + qaDelta.orders;
    const totalNet = Math.round((base.today_net_earnings + qaDelta.net) * 100) / 100;
    const totalKm = Math.round((base.today_distance_km + qaDelta.km) * 10) / 10;
    return {
      today_completed_orders: totalOrders,
      today_net_earnings: totalNet,
      avg_payout_per_order: totalOrders > 0 ? Math.round((totalNet / totalOrders) * 100) / 100 : 0,
      today_distance_km: totalKm,
      daily_target: base.daily_target || 600,
      lifetime_completed_orders: base.lifetime_completed_orders + qaDelta.orders,
      loyalty_bonus_earned: base.loyalty_bonus_earned + qaDelta.bonusEarned,
      weekly_bars: base.weekly_bars.map((b) => ({
        day: b.day,
        amount: Math.round((b.amount + (qaDelta.weeklyByDay[b.day] ?? 0)) * 100) / 100,
      })),
    };
  }, [payoutSummary, qaDelta]);

  if (!isLoaded || (isSignedIn && meLoading)) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (!isSignedIn || !canDeliver) {
    return (
      <div className="min-h-svh bg-[#0D0F12] text-foreground">
        <NavigationHeader />
        <main className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-20 text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl border border-white/15 bg-card/70 shadow-xl backdrop-blur-xl">
            <Bike className="size-8 text-primary" />
          </div>
          <h1 className="font-heading text-3xl font-black tracking-tight text-foreground">
            Delivery Agent Portal
          </h1>
          <p className="text-sm text-muted-foreground">
            Complete partner onboarding or switch to Delivery Partner access to start accepting runs.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/delivery/register">
              <Button size="lg" className="gap-2 rounded-full font-semibold" data-testid="rider-onboard-cta">
                <UserPlus className="size-4" />
                Register as Partner
              </Button>
            </Link>
            {mode === "dev" && devAuthEnabled && (
              <Button
                size="lg"
                variant="outline"
                className="rounded-full"
                onClick={() => void devSignIn("rider@example.com", "Raju Rider", "partner", "9876500001")}
                data-testid="rider-dev-signin-btn"
              >
                Quick Demo Rider
              </Button>
            )}
          </div>
        </main>
      </div>
    );
  }

  const kitchenName = settings?.kitchen_name ?? BRAND_NAME;
  const backendRuns = orders ?? [];
  const allRuns = demoOrder ? [demoOrder, ...backendRuns] : backendRuns;

  return (
    <div className="min-h-svh bg-[#0D0F12] pb-28 text-foreground">
      <NavigationHeader />

      {/* Confetti overlay on delivery completion */}
      <AnimatePresence>
        {showConfetti && (
          <div className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden">
            {CONFETTI_PIECES.map((p, i) => (
              <motion.span
                key={i}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ x: p.dx, y: p.dy, scale: [0.4, 1.3, 0.8], opacity: [1, 1, 0], rotate: p.rot }}
                transition={{ duration: 1.05, ease: "easeOut" }}
                style={{ backgroundColor: p.color }}
                className="fixed size-3 rounded-sm shadow"
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Surprise 100-Order Milestone Celebration Modal */}
      <MilestoneCelebrationModal
        bonusAmount={milestoneModalBonus}
        milestoneOrders={Math.max(100, Math.floor(mergedSummary.lifetime_completed_orders / 100) * 100)}
        onClose={() => setMilestoneModalBonus(null)}
      />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        {/* iOS Glass Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-white/15 bg-card/70 p-4 shadow-xl backdrop-blur-xl">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  isOnlineNet && dutyOnline
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-400",
                )}
              >
                {isOnlineNet ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
                {dutyOnline ? (isOnlineNet ? "Live Connected" : "Reconnecting") : "Off Duty"}
              </span>
              {partnerProfile?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-sky-400">
                  <ShieldCheck className="size-3" />
                  {partnerProfile.vehicleType} · {partnerProfile.aadhaarDisplay}
                </span>
              )}
            </div>
            <h1 className="font-heading text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              Rider Command
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                hapticTap(12);
                setDutyOnline((d) => !d);
              }}
              data-testid="rider-duty-toggle"
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                dutyOnline
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                  : "border-white/15 bg-secondary/50 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-9 items-center rounded-full p-0.5 transition-colors",
                  dutyOnline ? "justify-end bg-emerald-500" : "justify-start bg-zinc-600",
                )}
              >
                <motion.span layout className="size-4 rounded-full bg-white shadow" />
              </span>
              {dutyOnline ? "Online" : "Offline"}
            </button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                hapticTap(8);
                toggleSoundMuted();
              }}
              className="gap-1.5 rounded-full border-white/15"
              data-testid="rider-mute-toggle"
            >
              {soundMuted ? <VolumeX className="size-3.5 text-muted-foreground" /> : <Volume2 className="size-3.5 text-primary" />}
              {soundMuted ? "Muted" : "Sound On"}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                hapticTap(10);
                playRiderReadyPickupChime();
                toast.success("Played Rider Pickup Chime!");
              }}
              className="gap-1.5 rounded-full"
              data-testid="rider-test-sound-btn"
            >
              <Sparkles className="size-3.5 text-amber-400" />
              Test Sound
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                hapticTap(8);
                replayCurrentIntro();
              }}
              className="gap-1.5 rounded-full border-white/15"
              data-testid="rider-replay-intro-btn"
            >
              <RotateCcw className="size-3.5 text-amber-400" />
              Replay Intro
            </Button>

            <Link to="/delivery/register">
              <Button type="button" size="sm" variant="ghost" className="gap-1 rounded-full text-xs">
                <UserPlus className="size-3.5" />
                KYC
              </Button>
            </Link>
          </div>
        </div>

        {/* Visual iOS Fitness-style Rider Payout Meter & Weekly Spark-Bars */}
        <PayoutMeterCard summary={mergedSummary} />

        {/* Quick Issue Alert shortcut */}
        <button
          type="button"
          onClick={() => {
            hapticTap(10);
            const firstActive =
              allRuns.find((o) => o.status !== "delivered" && o.status !== "cancelled") ??
              allRuns[0] ??
              DEMO_SAMPLE_ORDER;
            setIssueSheetOrder(firstActive);
          }}
          data-testid="rider-open-issue-sheet-btn"
          className="flex w-full items-center justify-between rounded-[22px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left backdrop-blur-xl transition-colors hover:bg-amber-500/15"
        >
          <span className="flex items-center gap-2.5 text-xs font-semibold text-foreground">
            <AlertTriangle className="size-4 text-amber-400" />
            Report Live Delay / Issue to Customer
          </span>
          <span className="text-[11px] font-medium text-amber-300">1-Tap Presets →</span>
        </button>

        {/* Active Delivery Runs */}
        {!dutyOnline ? (
          <Card className="rounded-[24px] border-white/15 bg-card/60 backdrop-blur-xl">
            <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
              <Bike className="size-10 text-muted-foreground" />
              <p className="font-heading font-bold text-foreground">You are Off Duty</p>
              <p className="text-xs text-muted-foreground">Switch Duty Online above to receive live kitchen runs.</p>
            </CardContent>
          </Card>
        ) : isPending && !demoOrder ? (
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : allRuns.length === 0 ? (
          <Card className="rounded-[24px] border-dashed border-white/15 bg-card/60 backdrop-blur-xl">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <Bike className="size-10 text-muted-foreground" />
              <p className="font-heading font-bold text-foreground">No live runs assigned yet</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Assigned orders appear automatically. Test audio, swipe delivery states, and payout growth using Simulate Status below!
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => triggerSimulatedStatus("ready")}
                data-testid="load-demo-run-btn"
              >
                <FlaskConical className="size-3.5 text-primary" />
                Load Demo Delivery Run (#NCK-1042)
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {allRuns.map((order) => {
              const showCustomerExpanded = ["out_for_delivery", "reached_location", "delivered"].includes(
                order.status,
              );
              const tripKm = order.delivery_distance_km ?? 1.5;
              const tripNet = order.rider_net_payout ?? computeTripEarnings(tripKm);
              const sliderConfig =
                order.status === "out_for_delivery"
                  ? { label: "Swipe to Confirm Reached", next: "reached_location" as OrderStatus }
                  : order.status === "reached_location"
                    ? { label: "Swipe to Complete Delivery", next: "delivered" as OrderStatus }
                    : !["delivered", "cancelled", "rejected"].includes(order.status)
                      ? { label: "Swipe to Confirm Pickup", next: "out_for_delivery" as OrderStatus }
                      : null;

              return (
                <Card
                  key={order.id}
                  className="overflow-hidden rounded-[26px] border border-white/15 bg-card/80 shadow-2xl backdrop-blur-xl"
                  data-testid={`rider-order-card-${order.id}`}
                >
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <PrepCountdownRing createdAt={order.created_at} etaMinutes={settings?.eta_minutes ?? 30} />
                      <div>
                        <p className="tabular-nums font-mono text-sm font-bold text-primary">
                          #NCK-{order.number}
                          {order.id === DEMO_SAMPLE_ORDER.id && (
                            <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-300">
                              QA Demo
                            </span>
                          )}
                        </p>
                        <CardTitle className="font-heading text-lg text-foreground">
                          {order.customer_name}
                        </CardTitle>
                        <p className="tabular-nums text-xs text-muted-foreground">{fmtDateTime(order.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusBadge status={order.status} />
                      {/* Trip Payout Pill (shows only net trip payout & distance) */}
                      <span
                        className="tabular-nums rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-0.5 font-mono text-xs font-bold text-emerald-400"
                        data-testid={`rider-trip-payout-${order.id}`}
                      >
                        {tripKm.toFixed(1)} km · Earn {inr(tripNet)}
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4 pt-4 text-sm">
                    {/* Items breakdown */}
                    <div className="rounded-2xl border border-white/10 bg-secondary/35 p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-semibold uppercase tracking-wider">Order Items</span>
                        <span className="rounded-full border border-white/10 bg-card px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                          {order.payment_status === "paid" || order.payment_method === "upi"
                            ? `Prepaid · ${PAYMENT_LABELS[order.payment_app || "upi"] ?? "UPI QR"}`
                            : "Cash"}
                        </span>
                      </div>
                      <ul className="space-y-1 text-xs text-foreground">
                        {order.items.map((it, idx) => (
                          <li key={`${it.item_id}-${idx}`} className="flex justify-between">
                            <span>
                              <span className="tabular-nums font-mono font-bold text-primary">{it.qty}×</span> {it.name}
                              {it.variant ? ` (${it.variant})` : ""}
                            </span>
                            <span className="tabular-nums font-mono text-muted-foreground">
                              {inr(it.price * it.qty)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Kitchen Pickup Card */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-3.5">
                      <div className="space-y-0.5">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <MapPin className="size-3.5 text-primary" />
                          Pickup: {kitchenName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">Official Kitchen Pin · Ready for Rider</p>
                      </div>
                      <a
                        href={settings?.location_url || KITCHEN_LOCATION_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow hover:brightness-110"
                        data-testid={`navigate-kitchen-${order.id}`}
                      >
                        <Navigation className="size-3.5" />
                        Navigate to Kitchen
                        <ExternalLink className="size-3" />
                      </a>
                    </div>

                    {/* Customer Card */}
                    <div
                      className={cn(
                        "space-y-2.5 rounded-2xl border p-3.5 transition-all",
                        showCustomerExpanded
                          ? "border-emerald-500/35 bg-emerald-500/10"
                          : "border-white/10 bg-secondary/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Drop-off · {order.customer_name} ({tripKm.toFixed(1)} km)
                          </p>
                          <p className="mt-1 flex items-start gap-1.5 text-xs text-foreground">
                            <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                            <span>{order.address}</span>
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => setIssueSheetOrder(order)}
                          className="shrink-0 gap-1 rounded-full"
                        >
                          <AlertTriangle className="size-3 text-amber-400" />
                          Issue
                        </Button>
                      </div>
                      {order.note && <p className="text-xs font-medium text-amber-400">Landmark / Note: {order.note}</p>}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <a
                          href={`tel:${order.customer_phone}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:border-primary"
                        >
                          <Phone className="size-3.5 text-primary" />
                          Call Customer
                        </a>
                        <WhatsAppButton
                          href={waLink(order.whatsapp_number || order.customer_phone, waMessages.riderPing(order, kitchenName))}
                          testid={`rider-whatsapp-${order.id}`}
                        >
                          WhatsApp Live Tracking
                        </WhatsAppButton>
                      </div>
                    </div>

                    {order.status === "reached_location" && (
                      <div className="grid gap-2 rounded-2xl border border-white/15 bg-secondary/40 p-3 sm:grid-cols-2">
                        <Input
                          value={proofOtp[order.id] ?? ""}
                          onChange={(e) => setProofOtp((p) => ({ ...p, [order.id]: e.target.value.slice(0, 4) }))}
                          placeholder="Optional Delivery OTP (e.g. 4210)"
                          className="h-9 rounded-xl bg-card font-mono text-xs"
                        />
                        <label className="flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/25 bg-card px-3 text-xs font-medium text-foreground">
                          <Camera className="size-3.5 text-primary" />
                          {proofPhoto[order.id] ? proofPhoto[order.id] : "Photo Proof (Optional)"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleProofPhoto(order.id, e)}
                          />
                        </label>
                      </div>
                    )}

                    {sliderConfig && (
                      <SlideToOrder
                        key={`${order.id}-${order.status}`}
                        label={sliderConfig.label}
                        isPending={advanceStatus.isPending}
                        onSlideComplete={() => handleSliderAdvance(order, sliderConfig.next)}
                      />
                    )}

                    {order.status === "delivered" && (
                      <div className="flex items-center justify-between rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="size-4" />
                          Delivery Completed · {inr(tripNet)} Credited
                        </span>
                        {order.id === DEMO_SAMPLE_ORDER.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setDemoOrder(null);
                              clearDeliverySync();
                            }}
                            className="underline"
                          >
                            Reset Demo
                          </button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Support FAB */}
      <a
        href={CALL_DEVELOPER_TEL}
        data-testid="rider-support-fab"
        title={`Support: ${CALL_DEVELOPER_DISPLAY}`}
        className="fixed bottom-24 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-white/20 bg-primary px-4 py-3 text-xs font-bold text-primary-foreground shadow-2xl shadow-primary/40 transition-transform hover:scale-105 sm:right-6"
      >
        <Phone className="size-4" />
        Support · {CALL_DEVELOPER_DISPLAY}
      </a>

      {/* Quick Issue Bottom Sheet */}
      <AnimatePresence>
        {issueSheetOrder && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIssueSheetOrder(null)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="relative z-10 w-full max-w-md space-y-4 rounded-t-[28px] border border-white/15 bg-card p-6 shadow-2xl sm:rounded-[28px]"
              data-testid="rider-issue-bottom-sheet"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-heading text-lg font-bold text-foreground">Quick Status Update</p>
                  <p className="text-xs text-muted-foreground">
                    Alert customer on Order #{issueSheetOrder.number} immediately
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIssueSheetOrder(null)}
                  className="flex size-8 items-center justify-center rounded-full bg-secondary text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="grid gap-2.5">
                {ISSUE_PRESETS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    variant="outline"
                    disabled={sendIssue.isPending}
                    onClick={() => {
                      hapticTap(10);
                      sendIssue.mutate({ orderId: issueSheetOrder.id, issue: preset });
                    }}
                    className="h-12 justify-start gap-2.5 rounded-2xl border-white/15 text-sm font-semibold"
                    data-testid={`issue-preset-${preset.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  >
                    <AlertTriangle className="size-4 text-amber-400" />
                    {preset}
                  </Button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Collapsible QA "Simulate Status" Floating Bar (+10 Simulated Orders) */}
      <div className="fixed bottom-3 left-3 right-3 z-40 mx-auto max-w-4xl rounded-2xl border border-white/15 bg-[#14171D]/95 p-2.5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-400">
            <FlaskConical className="size-3.5" />
            QA Simulate Status &amp; Payouts
          </span>
          <button
            type="button"
            onClick={() => setQaOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-foreground"
            data-testid="qa-simulate-toggle"
          >
            {qaOpen ? (
              <>
                Hide <ChevronDown className="size-3" />
              </>
            ) : (
              <>
                Show <ChevronUp className="size-3" />
              </>
            )}
          </button>
        </div>
        {qaOpen && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(
              [
                { key: "preparing", label: "1. PREPARING" },
                { key: "ready", label: "2. READY_TO_PICKUP" },
                { key: "out_for_delivery", label: "3. OUT_FOR_DELIVERY" },
                { key: "reached_location", label: "4. REACHED_LOCATION" },
                { key: "delivered", label: "5. DELIVERED" },
              ] as const
            ).map((btn) => (
              <Button
                key={btn.key}
                type="button"
                size="xs"
                variant={demoOrder?.status === btn.key ? "default" : "secondary"}
                onClick={() => triggerSimulatedStatus(btn.key)}
                data-testid={`qa-sim-${btn.key}`}
                className="rounded-full text-[11px] font-semibold"
              >
                {btn.label}
              </Button>
            ))}

            <Button
              type="button"
              size="xs"
              onClick={() => {
                hapticSuccess();
                playDeliveredSound();
                recordCompletedSimOrders(10, SAMPLE_DISTANCES);
                toast.success("+10 Simulated Orders credited to Payout Meter!");
              }}
              data-testid="qa-sim-plus-10"
              className="rounded-full bg-emerald-600 text-[11px] font-bold text-white hover:bg-emerald-500"
            >
              +10 Simulated Orders
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
