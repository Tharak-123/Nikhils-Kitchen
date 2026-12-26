import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import OrderTimeline from "@/components/OrderTimeline";
import StatusBadge from "@/components/StatusBadge";
import WhatsAppButton from "@/components/WhatsAppButton";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import { fmtDateTime, inr, PAYMENT_LABELS } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { KitchenSettings, Order } from "@/lib/types";

/** Customer-facing order card: live timeline + WhatsApp ping to the kitchen. */
export default function OrderCard({ order }: { order: Order }) {
  const qc = useQueryClient();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const cancel = useMutation({
    mutationFn: () => apiPatch<Order>(`/orders/${order.id}/status`, { status: "cancelled" }),
    onSuccess: () => {
      toast.success("Order cancelled");
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => {
      const detail = e instanceof ApiError ? (e.body as { detail?: unknown } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "Could not cancel");
    },
  });

  const kitchenName = settings?.kitchen_name ?? "Nikhil's Cloud Kitchen";
  const effectiveEta = (settings?.eta_minutes ?? 35) + (settings?.busy_mode ? 10 : 0);

  return (
    <Card className="gap-4 rounded-[24px] border-border bg-card/90 shadow-md">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <p className="tabular-nums font-mono text-sm font-semibold text-primary" data-testid={`order-card-number-${order.number}`}>
            #{order.number}
          </p>
          <p className="tabular-nums text-xs text-muted-foreground">{fmtDateTime(order.created_at)}</p>
        </div>
        <StatusBadge status={order.status} />
      </CardHeader>

      <CardContent className="space-y-4">
        <ul className="space-y-1 text-sm">
          {order.items.map((i, idx) => (
            <li key={`${i.item_id}-${idx}`} className="flex justify-between gap-4">
              <span className="text-foreground">
                <span className="tabular-nums font-mono text-muted-foreground">{i.qty}×</span> {i.name}
                {i.variant && (
                  <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {i.variant}
                  </span>
                )}
                {i.portion && i.portion !== "Regular" && (
                  <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px]">{i.portion}</span>
                )}
                {!i.is_veg && <span className="ml-1.5 inline-block size-2 rounded-full bg-red-500 align-middle" />}
              </span>
              <span className="tabular-nums font-mono text-muted-foreground">{inr(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-border py-2 text-xs text-muted-foreground">
          <span>📍 {order.address}</span>
          <a href={`tel:${order.customer_phone}`} className="tabular-nums flex items-center gap-1 hover:text-foreground">
            <Phone className="size-3" /> {order.customer_phone}
          </a>
        </div>

        <OrderTimeline status={order.status} createdAt={order.created_at} etaMinutes={effectiveEta} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {PAYMENT_LABELS[order.payment_method]} ·{" "}
            <span className={order.payment_status === "paid" ? "text-emerald-500" : "text-amber-500"}>
              {order.payment_status === "paid" ? "paid" : "due on delivery"}
            </span>
            <span className="tabular-nums ml-2 font-mono text-base font-semibold text-foreground">{inr(order.total)}</span>
          </div>
          <div className="flex gap-2">
            {settings?.kitchen_whatsapp && (
              <WhatsAppButton
                href={waLink(settings.kitchen_whatsapp, waMessages.customerPing(order, kitchenName))}
                testid={`whatsapp-order-cta-${order.id}`}
              >
                Ask on WhatsApp
              </WhatsAppButton>
            )}
            {order.status === "placed" && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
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
        </div>
      </CardContent>
    </Card>
  );
}
