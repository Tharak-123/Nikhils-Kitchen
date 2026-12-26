import { Link, Navigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Bike, Loader2, MapPin, Phone, QrCode } from "lucide-react";
import NavigationHeader from "@/components/NavigationHeader";
import OrderTimeline from "@/components/OrderTimeline";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import { fmtDateTime, inr, PAYMENT_LABELS } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Order } from "@/lib/types";

export default function OrderTrack() {
  const { orderId } = useParams<{ orderId: string }>();
  const { isLoaded, isSignedIn } = useAppAuth();
  const qc = useQueryClient();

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

  const kitchenName = settings?.kitchen_name ?? "Nikhil's Cloud Kitchen";
  const effectiveEta = (settings?.eta_minutes ?? 35) + (settings?.busy_mode ? 10 : 0);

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
            <Card className="rounded-[28px] border-border bg-card shadow-xl">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="tabular-nums font-mono text-sm font-semibold text-primary">Order #{order.number}</p>
                  <CardTitle className="mt-0.5 font-heading text-2xl text-foreground">Live order tracker</CardTitle>
                  <p className="tabular-nums text-xs text-muted-foreground">Placed {fmtDateTime(order.created_at)}</p>
                </div>
                <StatusBadge status={order.status} />
              </CardHeader>
              <CardContent className="space-y-6">
                <OrderTimeline status={order.status} createdAt={order.created_at} etaMinutes={effectiveEta} />

                {order.partner_name && (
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
                  </div>

                  <div className="space-y-2 rounded-2xl border border-border bg-secondary/35 p-4 text-sm">
                    <p className="font-heading font-semibold text-foreground">Payment &amp; bill</p>
                    <p className="text-xs text-muted-foreground">
                      {PAYMENT_LABELS[order.payment_method] ?? order.payment_method} ·{" "}
                      <span className={order.payment_status === "paid" ? "text-emerald-500" : "text-amber-500"}>
                        {order.payment_status === "paid" ? "Paid" : "Due on delivery"}
                      </span>
                    </p>
                    {order.payment_method === "upi" && settings?.upi_id && (
                      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                        <QrCode className="size-4 text-primary" />
                        <span>
                          UPI ID: <strong className="font-mono text-foreground">{settings.upi_id}</strong>
                        </span>
                      </div>
                    )}
                    <div className="space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="tabular-nums font-mono">{inr(order.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delivery fee</span>
                        <span className="tabular-nums font-mono">{order.delivery_fee === 0 ? "FREE" : inr(order.delivery_fee)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-semibold text-foreground">
                        <span>Total</span>
                        <span className="tabular-nums font-mono text-primary">{inr(order.total)}</span>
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
          </div>
        )}
      </main>
    </div>
  );
}
