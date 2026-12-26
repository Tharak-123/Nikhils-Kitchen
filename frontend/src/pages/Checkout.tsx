import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Banknote, ExternalLink, Loader2, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import NavigationHeader from "@/components/NavigationHeader";
import SlideToOrder from "@/components/SlideToOrder";
import { useCart } from "@/components/CartContext";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { inr, PAYMENT_LABELS } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { useMe } from "@/lib/useMe";
import type { KitchenSettings, Order, OrderCreateBody, PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

const UPI_APPS = [
  { name: "GPay", scheme: "tez://upi/pay" },
  { name: "PhonePe", scheme: "phonepe://pay" },
  { name: "Paytm", scheme: "paytmmp://pay" },
] as const;

export default function Checkout() {
  const { isLoaded, isSignedIn, user } = useAppAuth();
  const { me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { lines, subtotal, clear } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cod");
  const [touchedName, setTouchedName] = useState(false);
  const [touchedPhone, setTouchedPhone] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!touchedName && (user?.fullName || me?.name)) setName(user?.fullName || me?.name || "");
  }, [user, me, touchedName]);
  useEffect(() => {
    if (!touchedPhone && me?.phone) setPhone(me.phone);
  }, [me, touchedPhone]);

  const deliveryFeeAmount = settings?.delivery_fee ?? 45;
  const freeAbove = settings?.free_delivery_above ?? 0;
  const fee = freeAbove > 0 && subtotal >= freeAbove ? 0 : deliveryFeeAmount;
  const total = subtotal + fee;

  const place = useMutation({
    mutationFn: (body: OrderCreateBody) => apiPost<Order>("/orders", body),
    onSuccess: (order) => {
      clear();
      toast.success(`Order #${order.number} placed! Live tracking active.`);
      void qc.invalidateQueries({ queryKey: ["orders"] });
      navigate(`/orders/${order.id}`);
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const detail = (e.body as { detail?: unknown } | null)?.detail;
        if (typeof detail === "string") {
          toast.error(detail);
        } else if (Array.isArray(detail) && detail.length > 0) {
          const first = detail[0] as { msg?: string };
          toast.error(first.msg ?? "Please check your delivery details");
        } else {
          toast.error("Could not place your order");
        }
      } else {
        toast.error("Could not place your order — please try again");
      }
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

  const submit = () => {
    if (lines.length === 0 || place.isPending) return;
    if (name.trim().length < 2) return toast.error("Please add your name");
    if (phone.replace(/\D/g, "").length < 10) return toast.error("Please add a valid phone number");
    if (address.trim().length < 10) return toast.error("Please add your full delivery address");
    place.mutate({
      items: lines.map((l) => ({
        item_id: l.item.id,
        qty: l.qty,
        spice_level: l.spice_level,
        variant: l.variant,
        portion: l.portion,
        addons: l.addons ?? [],
      })),
      customer_name: name,
      customer_phone: phone,
      address,
      note,
      payment_method: method,
    });
  };

  const closed = settings ? !settings.kitchen_open : false;
  const upiParams = new URLSearchParams({
    pa: settings?.upi_id || "nikhilscloudkitchen@upi",
    pn: settings?.upi_name || "Nikhil's Cloud Kitchen",
    am: total.toFixed(2),
    cu: "INR",
    tn: "Nikhil's Cloud Kitchen Order",
  }).toString();

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <h1 className="font-heading text-3xl font-black tracking-tight text-foreground sm:text-4xl">Checkout</h1>
        {closed && (
          <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            The kitchen is closed right now — you can still build your plate and order when it reopens.
          </p>
        )}

        {lines.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="text-lg font-medium text-foreground">Your plate is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">Add a dish or two before checkout.</p>
            <Link to="/menu" className="mt-4 inline-block">
              <Button variant="outline" className="rounded-full" data-testid="checkout-back-to-menu">
                Back to the menu
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_400px]">
            {/* Delivery + payment */}
            <div className="space-y-5">
              <Card className="rounded-[24px] border-border bg-card">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">Delivery details</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="co-name">Your name</Label>
                    <Input
                      id="co-name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setTouchedName(true);
                      }}
                      placeholder="Nikhil Reddy"
                      data-testid="checkout-input-name"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="co-phone">Phone (WhatsApp)</Label>
                    <Input
                      id="co-phone"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setTouchedPhone(true);
                      }}
                      placeholder="98765 43210"
                      inputMode="tel"
                      data-testid="checkout-input-phone"
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="co-address">Delivery address</Label>
                    <Textarea
                      id="co-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat, landmark, area…"
                      rows={3}
                      data-testid="checkout-input-address"
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="co-note">Note for the kitchen (optional)</Label>
                    <Input
                      id="co-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Less spicy, extra chutney…"
                      data-testid="checkout-input-note"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[24px] border-border bg-card">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">Payment &amp; UPI quick-pay</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        { key: "cod", icon: Banknote, desc: "Pay cash when your rider arrives" },
                        { key: "upi", icon: QrCode, desc: `Scan or launch UPI to ${settings?.upi_id || "our UPI"}` },
                      ] as const
                    ).map((opt) => (
                      <button
                        type="button"
                        key={opt.key}
                        onClick={() => {
                          hapticTap(10);
                          setMethod(opt.key);
                        }}
                        data-testid={`payment-method-${opt.key}`}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border p-4 text-left transition-all",
                          method === opt.key
                            ? "border-primary bg-primary/10 shadow-md"
                            : "border-border bg-secondary/40 hover:border-primary/40",
                        )}
                      >
                        <opt.icon className={cn("mt-0.5 size-5", method === opt.key ? "text-primary" : "text-muted-foreground")} />
                        <span>
                          <span className="block font-medium text-foreground">{PAYMENT_LABELS[opt.key]}</span>
                          <span className="block text-xs text-muted-foreground">{opt.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>

                  {method === "upi" && (
                    <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3.5" data-testid="upi-intent-panel">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">UPI Intent Quick-Pay</span>
                        <span className="tabular-nums font-mono font-semibold text-primary">{settings?.upi_id || "nikhilscloudkitchen@upi"}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {UPI_APPS.map((app) => (
                          <a
                            key={app.name}
                            href={`${app.scheme}?${upiParams}`}
                            onClick={() => hapticTap(10)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary"
                          >
                            {app.name}
                            <ExternalLink className="size-3 text-muted-foreground" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Bill + Slide to Order */}
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Card className="rounded-[24px] border-border bg-card shadow-xl">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">Your bill</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-sm">
                    {lines.map((l) => (
                      <li key={l.lineKey} className="flex justify-between gap-4" data-testid={`checkout-line-${l.item.id}`}>
                        <div>
                          <span>
                            <span className="tabular-nums font-mono text-muted-foreground">{l.qty}×</span> {l.item.name}
                          </span>
                          {(l.variant || (l.portion && l.portion !== "Regular") || l.addons?.length) ? (
                            <p className="text-[11px] text-muted-foreground">
                              {[l.variant, l.portion !== "Regular" ? l.portion : null, ...(l.addons ?? [])]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                        </div>
                        <span className="tabular-nums shrink-0 font-mono text-muted-foreground">
                          {inr(l.unitPrice * l.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-1.5 border-t border-border pt-3 text-sm text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-mono">{inr(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee (Flat)</span>
                      <span className="tabular-nums font-mono">{fee === 0 ? "FREE" : inr(fee)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                      <span>Total ({inr(subtotal)} + {inr(fee)})</span>
                      <span className="tabular-nums font-mono text-lg text-primary" data-testid="checkout-total">
                        {inr(total)}
                      </span>
                    </div>
                  </div>

                  <SlideToOrder
                    label={`Slide to order · ${inr(total)}`}
                    disabled={closed}
                    isPending={place.isPending}
                    onSlideComplete={submit}
                  />

                  <a
                    href={`https://wa.me/${(settings?.kitchen_whatsapp || "918309355542").replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Hi ${settings?.kitchen_name || "Nikhil's Cloud Kitchen"}!\nOrder Draft:\n${lines
                        .map((l) => `${l.qty}x ${l.item.name}${l.variant ? ` (${l.variant})` : ""} - ₹${l.unitPrice * l.qty}`)
                        .join("\n")}\nSubtotal: ₹${subtotal} + ₹${fee} Delivery Fee = Total: ₹${total}\nName: ${name || "Customer"}\nPhone: ${phone || "-"}\nAddress: ${address || "-"}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-2.5 text-xs font-semibold text-emerald-500 transition-colors hover:bg-[#25D366]/20"
                    data-testid="checkout-whatsapp-dispatch"
                  >
                    Quick WhatsApp Dispatch to {settings?.admin_phone || "8309355542"}
                  </a>

                  <p className="text-center text-xs text-muted-foreground">
                    Admin alerts go to {settings?.admin_phone || "8309355542"} · Support &amp; Catering: {settings?.support_phone || "7337331372"}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
