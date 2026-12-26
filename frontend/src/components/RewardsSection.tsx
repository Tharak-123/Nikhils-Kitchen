import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Check, Crown, Gift, Sparkles, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import BrandLogo from "@/components/BrandLogo";
import { useCart } from "@/components/CartContext";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { BRAND_NAME } from "@/lib/brand";
import { inr } from "@/lib/format";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import type { LoyaltySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CouponCardDef {
  code: string;
  badge: string;
  title: string;
  subtitle: string;
  rule: string;
  minSubtotal: number;
  highlight: string;
}

const STATIC_COUPONS: CouponCardDef[] = [
  {
    code: "QUALITY10",
    badge: "10% OFF",
    title: "Royal 10% Savings",
    subtitle: "Save 10% (up to ₹120) on orders ₹499+",
    rule: "Min order ₹499",
    minSubtotal: 499,
    highlight: "from-[#DC2626]/20 via-transparent to-[#F59E0B]/20",
  },
  {
    code: "FREEDEL",
    badge: "FREE DELIVERY",
    title: "Zero ₹45 Delivery Fee",
    subtitle: "Waives the flat ₹45 delivery fee on orders ₹699+",
    rule: "Min order ₹699",
    minSubtotal: 699,
    highlight: "from-emerald-500/20 via-transparent to-[#DC2626]/15",
  },
];

/** Dedicated animated Rewards & Coupons showcase with Order X of 6 tracker & NIKHIL100 vouchers. */
export default function RewardsSection({ compact = false }: { compact?: boolean }) {
  const { isSignedIn } = useAppAuth();
  const { subtotal, couponCode, applyCoupon } = useCart();
  const navigate = useNavigate();

  const { data: loyalty } = useQuery({
    queryKey: ["loyalty-me"],
    queryFn: () => apiGet<LoyaltySummary>("/loyalty/me"),
    enabled: isSignedIn,
    staleTime: 30_000,
  });

  const activeVouchers = (loyalty?.vouchers ?? []).filter((v) => !v.used);
  const cycleCount = loyalty?.cycle_progress ?? 0;
  const nextIsSixth = loyalty?.next_is_sixth ?? false;

  const handleApply = (code: string, minSubtotal: number) => {
    if (couponCode === code) {
      applyCoupon(null);
      toast.info(`Removed ${code}`);
      return;
    }
    if (subtotal > 0 && subtotal < minSubtotal) {
      hapticTap(12);
      toast.error(`Add ${inr(minSubtotal - subtotal)} more to apply ${code}`);
      return;
    }
    hapticSuccess();
    applyCoupon(code);
    toast.success(`Coupon ${code} applied!`);
    if (subtotal === 0) navigate("/menu");
  };

  return (
    <section className={cn("space-y-6", !compact && "mx-auto max-w-7xl px-4 py-14 sm:px-6")} data-testid="rewards-coupons-section">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.25em] text-primary">
            <Crown className="size-3.5" />
            Rewards &amp; Coupons
          </p>
          <h2 className="mt-1 font-heading text-3xl font-bold tracking-tight text-foreground">
            Nikhil&apos;s Cloud Kitchen Perks
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Orders above ₹1,000 unlock a voucher. Every 6th order above ₹1,000 gets 10% OFF + Free Delivery automatically!
          </p>
        </div>
      </div>

      {/* 6th Order Animated Progress Tracker */}
      <div className="ios-glass relative overflow-hidden rounded-[24px] border border-border p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="size-11 rounded-full border border-primary/40 shadow-md" />
            <div>
              <p className="font-heading text-base font-bold text-foreground">
                {nextIsSixth
                  ? "🎉 Your next order is Order 6 of 6!"
                  : `Order ${cycleCount} of 6 towards VIP Reward`}
              </p>
              <p className="text-xs text-muted-foreground">
                On every 6th order above ₹1,000: automatic <strong className="text-primary">10% Discount + Free Delivery</strong>
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
            {nextIsSixth ? "6 / 6 UNLOCKED" : `${cycleCount} / 6`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-6 gap-2" data-testid="loyalty-progress-bar">
          {Array.from({ length: 6 }).map((_, idx) => {
            const filled = nextIsSixth || idx < cycleCount;
            const isSixthSlot = idx === 5;
            return (
              <motion.div
                key={idx}
                initial={{ scaleX: 0.85, opacity: 0.6 }}
                whileInView={{ scaleX: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05, duration: 0.35 }}
                className={cn(
                  "flex h-9 items-center justify-center rounded-xl border text-xs font-bold transition-colors",
                  filled
                    ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                    : isSixthSlot
                      ? "border-amber-500/50 bg-amber-500/10 text-amber-500"
                      : "border-border bg-secondary/50 text-muted-foreground",
                )}
              >
                {isSixthSlot ? "6th ★" : `#${idx + 1}`}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Ticket-style glassmorphic coupon cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Unlocked > ₹1,000 Voucher Card */}
        <motion.div
          whileHover={{ y: -4, scale: 1.015 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="coupon-shimmer relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-card to-primary/15 p-5 shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <BrandLogo className="size-8 rounded-full border border-white/20" />
              <span className="text-[11px] font-semibold text-foreground">{BRAND_NAME}</span>
            </div>
            <span className="rounded-full bg-amber-500 px-2.5 py-0.5 font-mono text-[10px] font-bold text-black">
              {activeVouchers.length > 0 ? `${activeVouchers.length} UNLOCKED` : "₹1,000+ PERK"}
            </span>
          </div>

          <div className="my-4 space-y-1">
            <p className="flex items-center gap-1.5 font-heading text-lg font-bold text-foreground">
              <Gift className="size-4 text-amber-500" />
              ₹100 Voucher (`NIKHIL100`)
            </p>
            <p className="text-xs text-muted-foreground">
              {activeVouchers.length > 0
                ? "Unlocked! Apply flat ₹100 OFF on orders ₹499+."
                : "Automatically awarded whenever you place an order above ₹1,000."}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-border pt-3">
            <span className="font-mono text-xs font-bold tracking-wider text-primary">NIKHIL100</span>
            <Button
              type="button"
              size="sm"
              variant={couponCode === "NIKHIL100" ? "default" : "outline"}
              disabled={activeVouchers.length === 0}
              onClick={() => handleApply("NIKHIL100", 499)}
              className="rounded-full"
              data-testid="apply-coupon-NIKHIL100"
            >
              {couponCode === "NIKHIL100" ? (
                <>
                  <Check className="size-3.5" /> Applied
                </>
              ) : activeVouchers.length > 0 ? (
                "Apply Voucher"
              ) : (
                "Order >₹1,000 to unlock"
              )}
            </Button>
          </div>
        </motion.div>

        {STATIC_COUPONS.map((c) => {
          const isApplied = couponCode === c.code;
          return (
            <motion.div
              key={c.code}
              whileHover={{ y: -4, scale: 1.015 }}
              transition={{ type: "spring", stiffness: 320, damping: 22 }}
              className={cn(
                "coupon-shimmer relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-border bg-gradient-to-br p-5 shadow-lg",
                c.highlight,
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BrandLogo className="size-8 rounded-full border border-white/20" />
                  <span className="text-[11px] font-semibold text-foreground">{BRAND_NAME}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                  <Sparkles className="size-3" />
                  {c.badge}
                </span>
              </div>

              <div className="my-4 space-y-1">
                <p className="flex items-center gap-1.5 font-heading text-lg font-bold text-foreground">
                  <TicketPercent className="size-4 text-primary" />
                  {c.title}
                </p>
                <p className="text-xs text-muted-foreground">{c.subtitle}</p>
              </div>

              <div className="flex items-center justify-between border-t border-dashed border-border pt-3">
                <span className="font-mono text-xs font-bold tracking-wider text-foreground">
                  {c.code} · <span className="font-normal text-muted-foreground">{c.rule}</span>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={isApplied ? "default" : "outline"}
                  onClick={() => handleApply(c.code, c.minSubtotal)}
                  className="rounded-full"
                  data-testid={`apply-coupon-${c.code}`}
                >
                  {isApplied ? (
                    <>
                      <Check className="size-3.5" /> Applied
                    </>
                  ) : (
                    "Apply Coupon"
                  )}
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
