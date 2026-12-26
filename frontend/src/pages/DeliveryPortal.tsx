import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, CheckCircle2, Loader2, MapPin, Phone } from "lucide-react";
import NavigationHeader from "@/components/NavigationHeader";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import { fmtDateTime, inr, PAYMENT_LABELS } from "@/lib/format";
import { useMe } from "@/lib/useMe";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Order } from "@/lib/types";

export default function DeliveryPortal() {
  const { mode, isLoaded, isSignedIn, devSignIn } = useAppAuth();
  const { role, isLoading: meLoading } = useMe();
  const qc = useQueryClient();

  const canDeliver = role === "partner" || role === "admin";

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const { data: orders, isPending } = useQuery({
    queryKey: ["delivery-orders"],
    queryFn: () => apiGet<Order[]>("/delivery/orders"),
    enabled: canDeliver,
    refetchInterval: 5000,
  });

  const markDelivered = useMutation({
    mutationFn: (orderId: string) => apiPatch<Order>(`/orders/${orderId}/status`, { status: "delivered" }),
    onSuccess: (updated) => {
      toast.success(`Order #${updated.number} marked delivered!`);
      void qc.invalidateQueries({ queryKey: ["delivery-orders"] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => {
      const detail = e instanceof ApiError ? (e.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Could not update delivery status");
    },
  });

  if (!isLoaded || (isSignedIn && meLoading)) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (!isSignedIn || !canDeliver) {
    return (
      <div className="min-h-svh bg-background text-foreground">
        <NavigationHeader />
        <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-20 text-center">
          <Bike className="size-12 text-blue-500" />
          <h1 className="font-heading text-3xl font-bold text-foreground">Delivery Partner Portal</h1>
          <p className="text-sm text-muted-foreground">
            {isSignedIn
              ? "Your account does not have delivery partner access yet."
              : "Sign in as a Delivery Partner to view your assigned runs."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {mode === "dev" ? (
              <Button
                className="rounded-full"
                onClick={() => void devSignIn("rider@example.com", "Raju Rider", "partner")}
              >
                Switch to Delivery Partner (Dev)
              </Button>
            ) : (
              <Link to="/sign-in">
                <Button className="rounded-full">Sign in</Button>
              </Link>
            )}
            <Link to="/menu">
              <Button variant="outline" className="rounded-full">
                Back to menu
              </Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const kitchenName = settings?.kitchen_name ?? "Nikhil's Cloud Kitchen";
  const runs = orders ?? [];

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-blue-500">Fleet dispatch</p>
          <h1 className="font-heading text-3xl font-black tracking-tight text-foreground">Your delivery runs</h1>
        </div>

        {isPending ? (
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : runs.length === 0 ? (
          <Card className="rounded-[24px] border-dashed border-border bg-card/60">
            <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
              <Bike className="size-10 text-muted-foreground" />
              <p className="font-medium text-foreground">No runs assigned yet</p>
              <p className="text-sm text-muted-foreground">
                When Kitchen HQ assigns an order to you, it will appear here automatically.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {runs.map((order) => (
              <Card key={order.id} className="rounded-[24px] border-border bg-card shadow-md">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <p className="tabular-nums font-mono text-sm font-bold text-primary">Order #{order.number}</p>
                    <CardTitle className="font-heading text-lg text-foreground">{order.customer_name}</CardTitle>
                    <p className="tabular-nums text-xs text-muted-foreground">{fmtDateTime(order.created_at)}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="space-y-1.5 rounded-2xl border border-border bg-secondary/40 p-3">
                    <p className="flex items-start gap-2 text-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{order.address}</span>
                    </p>
                    <a
                      href={`tel:${order.customer_phone}`}
                      className="tabular-nums inline-flex items-center gap-2 text-xs text-primary hover:underline"
                    >
                      <Phone className="size-3.5" />
                      Call {order.customer_phone}
                    </a>
                    {order.note && <p className="text-xs text-amber-500">Note: {order.note}</p>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {PAYMENT_LABELS[order.payment_app || order.payment_method] ?? "Online UPI"} ·{" "}
                        {order.payment_status === "paid" ? "Paid Online" : "UTR Submitted"}
                      </p>
                      <p className="tabular-nums font-mono text-lg font-bold text-primary">
                        Order Value {inr(order.total)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <WhatsAppButton
                        href={waLink(order.customer_phone, waMessages.riderPing(order, kitchenName))}
                        testid={`rider-whatsapp-${order.id}`}
                      >
                        WhatsApp customer
                      </WhatsAppButton>
                      {order.status === "out_for_delivery" && (
                        <Button
                          size="sm"
                          className="gap-1.5 rounded-full"
                          disabled={markDelivered.isPending}
                          onClick={() => markDelivered.mutate(order.id)}
                          data-testid={`rider-status-update-${order.id}`}
                        >
                          <CheckCircle2 className="size-4" />
                          Mark delivered
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
