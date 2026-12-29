import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  BellRing,
  Bike,
  ExternalLink,
  Gift,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  QrCode,
} from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import BrandLogo from "@/components/BrandLogo";
import NavigationHeader from "@/components/NavigationHeader";
import OrderTimeline from "@/components/OrderTimeline";
import ReceiptCard from "@/components/ReceiptCard";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import { BRAND_NAME, KITCHEN_LOCATION_URL, OFFICIAL_UPI_ID } from "@/lib/brand";
import { useDeliverySync } from "@/lib/deliverySync";
import { fmtDateTime, inr, PAYMENT_LABELS, STATUS_LABELS } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { playCustomerStatusChime } from "@/lib/soundEffects";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Order, OrderStatus } from "@/lib/types";

export default function OrderTrack() {
  const { orderId } = useParams<{ orderId: string }>();
  const { isLoaded, isSignedIn } = useAppAuth();
  const qc = useQueryClient();
  const prevStatusRef = useRef<OrderStatus | null>(null);
  const prevIssueRef = useRef<string | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const demoSync = useDeliverySync();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const { data: order, isPending, isError } = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => apiGet<Order>(`/orders/${orderId}`),
    enabled: isLoaded && isSignedIn && !!orderId,
    refetchInterval: 5000,
  });

  const effectiveStatus: OrderStatus =
    demoSync?.status ?? order?.status ?? "placed";
  const effectiveIssue = demoSync?.issueNote || order?.rider_issue_note;

  // Customer status-change & rider quick-issue sound effects + live toasts
  useEffect(() => {
    if (!order && !demoSync?.status) return;
    const prev = prevStatusRef.current;
    prevStatusRef.current = effectiveStatus;
    if (prev && prev !== effectiveStatus) {
      playCustomerStatusChime(effectiveStatus);
      setPulseKey((k) => k + 1);
      toast.success(`Order update: ${STATUS_LABELS[effectiveStatus]}`);
    }
  }, [order, demoSync, effectiveStatus]);

  useEffect(() => {
    if (!effectiveIssue) return;
    if (prevIssueRef.current && prevIssueRef.current !== effectiveIssue) {
      toast.info(`Rider Update: ${effectiveIssue}`);
    } else if (!prevIssueRef.current && demoSync?.issueNote) {
      toast.info(`Rider Update: ${effectiveIssue}`);
    }
    prevIssueRef.current = effectiveIssue;
  }, [effectiveIssue, demoSync]);

  const cancel = useMutation({
    mutationFn: () => apiPatch<Order>(`/orders/${orderId}/status`, { status: "cancelled" }),
    onSuccess: () => {
      toast.success("Order cancelled");
      void qc.invalidateQueries({ queryKey: ["order", orderId] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => {
      const detail = e instanceof ApiError ? (e.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Could not cancel order");
    },
  });

  if (!isLoaded) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;

  const kitchenName = settings?.kitchen_name ?? BRAND_NAME;
  const effectiveEta = (settings?.eta_minutes ?? 35) + (settings?.busy_mode ? 10 : 0);

  const liveTrackingHref = order
    ? order.live_location_url?.trim()
      ? order.live_location_url.trim()
      : waLink(
          order.partner_phone || settings?.kitchen_whatsapp || "918309355542",
          waMessages.trackDeliveryPing(order, kitchenName),
        )
    : "";

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Back to my orders
        </Link>

        {isPending ? (
          <div className="mt-6 h-80 animate-pulse rounded-2xl border border-border bg-card" />
        ) : isError || !order ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
            Order not found or you don&apos;t have access to it.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Unlocked Loyalty / Voucher Banner */}
            {order.loyalty_reward_unlocked && (
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 20 }}
                className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-primary/10 to-amber-500/15 px-5 py-4 shadow-lg"
                data-testid="loyalty-unlock-banner"
              >
                <Gift className="size-6 shrink-0 text-amber-400" />
                <div>
                  <p className="font-heading text-sm font-bold text-foreground">Reward Unlocked! 🎉</p>
                  <p className="text-xs text-muted-foreground">{order.loyalty_reward_unlocked}</p>
                </div>
              </motion.div>
            )}

            <Card className="rounded-[28px] border-border bg-card shadow-xl">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BrandLogo className="size-11 rounded-full border border-primary/40 shadow-sm" />
                  <div>
                    <p className="tabular-nums font-mono text-sm font-semibold text-primary">
                      Order #{order.number}
                    </p>
                    <CardTitle className="mt-0.5 font-heading text-2xl text-foreground">
                      Live order tracker
                    </CardTitle>
                    <p className="tabular-nums text-xs text-muted-foreground">
                      Placed {fmtDateTime(order.created_at)}
                    </p>
                  </div>
                </div>
                <StatusBadge status={effectiveStatus} />
              </CardHeader>
              <CardContent className="space-y-6">
                <OrderTimeline
                  status={effectiveStatus}
                  createdAt={order.created_at}
                  etaMinutes={effectiveEta}
                  pulseKey={pulseKey}
                />

                {effectiveIssue && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-300">
                    <BellRing className="size-4 shrink-0 text-amber-400" />
                    <span>Rider Note: {effectiveIssue}</span>
                  </div>
                )}

                {/* Prominent WhatsApp Live Delivery Tracking when Out for Delivery or Reached */}
                {(effectiveStatus === "out_for_delivery" || effectiveStatus === "reached_location") && (
                  <motion.div
                    initial={{ y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#25D366]/45 bg-[#25D366]/10 p-4"
                    data-testid="whatsapp-live-tracking-box"
                  >
                    <div className="space-y-0.5">
                      <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                        <Bike className="size-4 text-[#25D366]" />
                        {order.partner_name
                          ? `${order.partner_name} is on the way!`
                          : "Your order is out for delivery!"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {order.live_location_url
                          ? "Live location link attached by the kitchen."
                          : "Tap to message your delivery partner for live WhatsApp location."}
                      </p>
                    </div>
                    <a
                      href={liveTrackingHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => hapticTap(10)}
                      data-testid="track-delivery-whatsapp-btn"
                      className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-xs font-bold text-black shadow-lg shadow-emerald-900/25 transition-transform hover:scale-[1.02]"
                    >
                      <Navigation className="size-3.5" />
                      Track Delivery Boy Live on WhatsApp
                      <ExternalLink className="size-3" />
                    </a>
                  </motion.div>
                )}

                {order.partner_name && effectiveStatus !== "out_for_delivery" && effectiveStatus !== "reached_location" && (
                  <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300">
                      <Bike className="size-4" />
                      Assigned rider: <strong className="text-foreground">{order.partner_name}</strong>
                    </span>
                    <span className="text-xs text-emerald-600 dark:text-emerald-300">Live dispatch</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 rounded-2xl border border-border bg-secondary/35 p-4 text-sm">
                    <p className="font-heading font-semibold text-foreground">Delivery details</p>
                    <p className="text-foreground">{order.customer_name}</p>
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      {order.address}
                    </p>
                    <p className="tabular-nums flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="size-3.5 shrink-0 text-primary" />
                      {order.customer_phone}
                    </p>
                    {order.note && <p className="text-xs text-amber-500">Note: {order.note}</p>}
                    <a
                      href={settings?.location_url || KITCHEN_LOCATION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      View Kitchen on Google Maps / Directions →
                    </a>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-border bg-secondary/35 p-4 text-sm">
                    <p className="font-heading font-semibold text-foreground">Online Payment &amp; Receipt</p>
                    <p className="text-xs text-muted-foreground">
                      {PAYMENT_LABELS[order.payment_app || order.payment_method] ?? "Online UPI"} ·{" "}
                      <span className={order.payment_status === "paid" ? "text-emerald-500" : "text-amber-500"}>
                        {order.payment_status === "paid" ? "Verified Paid" : "UTR Submitted"}
                      </span>
                    </p>
                    {order.utr && (
                      <p className="font-mono text-xs text-foreground">
                        UTR / Ref: <strong>{order.utr}</strong>
                      </p>
                    )}
                    <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                      <QrCode className="size-4 text-primary" />
                      <span>
                        UPI ID: <strong className="font-mono text-foreground">{settings?.upi_id || OFFICIAL_UPI_ID}</strong>
                      </span>
                    </div>
                    <div className="space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="tabular-nums font-mono">{inr(order.subtotal)}</span>
                      </div>
                      {order.discount > 0 && (
                        <div className="flex justify-between text-emerald-500">
                          <span>Discount ({order.coupon_code || "Reward"})</span>
                          <span className="tabular-nums font-mono">−{inr(order.discount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Delivery fee</span>
                        <span className="tabular-nums font-mono">
                          {order.delivery_fee === 0 ? "FREE" : inr(order.delivery_fee)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Platform &amp; App Maintenance Fee</span>
                        <span className="tabular-nums font-mono">
                          ₹{(order.platform_fee ?? settings?.platform_fee ?? 10.0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-semibold text-foreground">
                        <span>Total</span>
                        <AnimatedPrice value={order.total} className="text-primary" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-heading text-sm font-semibold text-foreground">Items ordered</p>
                  <ul className="divide-y divide-border rounded-2xl border border-border bg-secondary/25 px-4 text-sm">
                    {order.items.map((item, idx) => (
                      <li key={`${item.item_id}-${idx}`} className="flex items-center justify-between py-2.5">
                        <span>
                          <span className="tabular-nums font-mono text-muted-foreground">{item.qty}×</span> {item.name}
                          {item.variant && (
                            <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                              {item.variant}
                            </span>
                          )}
                          {item.portion && item.portion !== "Regular" && (
                            <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px]">{item.portion}</span>
                          )}
                        </span>
                        <span className="tabular-nums font-mono text-muted-foreground">{inr(item.price * item.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  {settings?.kitchen_whatsapp && (
                    <WhatsAppButton
                      href={waLink(settings.kitchen_whatsapp, waMessages.customerPing(order, kitchenName))}
                      testid="whatsapp-order-cta"
                    >
                      Ping kitchen on WhatsApp
                    </WhatsAppButton>
                  )}
                  {order.status === "placed" && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="rounded-full"
                      onClick={() => {
                        hapticTap(12);
                        cancel.mutate();
                      }}
                      disabled={cancel.isPending}
                      data-testid={`order-cancel-button-${order.id}`}
                    >
                      Cancel order
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Automated WhatsApp Bill & iOS E-Receipt Preview Card */}
            <ReceiptCard order={order} settings={settings} />
          </div>
        )}
      </main>
    </div>
  );
}
