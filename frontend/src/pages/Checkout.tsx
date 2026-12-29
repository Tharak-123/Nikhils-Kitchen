import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import BrandLogo from "@/components/BrandLogo";
import NavigationHeader from "@/components/NavigationHeader";
import SlideToOrder from "@/components/SlideToOrder";
import { Checkbox } from "@/components/ui/checkbox";
import { useCart } from "@/components/CartContext";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import {
  BRAND_NAME,
  KITCHEN_LOCATION_URL,
  OFFICIAL_QR_PRIMARY,
  OFFICIAL_UPI_ID,
} from "@/lib/brand";
import {
  calculateDistanceDeliveryFee,
  DELIVERY_AREA_PINS,
  haversineKm,
  KITCHEN_ORIGIN,
} from "@/lib/deliveryPricing";
import { inr } from "@/lib/format";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { playOrderPlacedSound } from "@/lib/soundEffects";
import { useMe } from "@/lib/useMe";
import type {
  KitchenSettings,
  LoyaltySummary,
  Order,
  OrderCreateBody,
  PaymentApp,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const UPI_APPS: { key: PaymentApp; name: string; scheme: string; accent: string }[] = [
  { key: "paytm", name: "Paytm", scheme: "paytmmp://pay", accent: "border-sky-500/40 bg-sky-500/10 text-sky-400" },
  { key: "gpay", name: "Google Pay (GPay)", scheme: "tez://upi/pay", accent: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" },
  { key: "phonepe", name: "PhonePe", scheme: "phonepe://pay", accent: "border-purple-500/40 bg-purple-500/10 text-purple-400" },
];

export default function Checkout() {
  const { isLoaded, isSignedIn, user } = useAppAuth();
  const { me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { lines, subtotal, couponCode, applyCoupon, clear } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [paymentApp, setPaymentApp] = useState<PaymentApp>("paytm");
  const [utr, setUtr] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrFallback, setQrFallback] = useState(false);
  const [touchedName, setTouchedName] = useState(false);
  const [touchedPhone, setTouchedPhone] = useState(false);
  const [touchedWhatsapp, setTouchedWhatsapp] = useState(false);
  const [distanceKm, setDistanceKm] = useState<number>(1.8);
  const [selectedPinLabel, setSelectedPinLabel] = useState<string>("YMR Colony");
  const [customerCoords, setCustomerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const { data: loyalty } = useQuery({
    queryKey: ["loyalty-me"],
    queryFn: () => apiGet<LoyaltySummary>("/loyalty/me"),
    enabled: isLoaded && isSignedIn,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!touchedName && (user?.fullName || me?.name)) setName(user?.fullName || me?.name || "");
  }, [user, me, touchedName]);
  useEffect(() => {
    if (!touchedPhone && me?.phone) setPhone(me.phone);
  }, [me, touchedPhone]);
  useEffect(() => {
    if (!touchedWhatsapp && (me?.phone || phone)) {
      const cleaned = (me?.phone || phone).replace(/\D/g, "").slice(-10);
      if (cleaned) setWhatsappNumber(cleaned);
    }
  }, [me, phone, touchedWhatsapp]);

  const upiId = settings?.upi_id || OFFICIAL_UPI_ID;
  const baseFee = calculateDistanceDeliveryFee(
    distanceKm,
    settings?.delivery_fee ?? 25,
    settings?.free_km_limit ?? 2,
    settings?.per_km_fee ?? 10,
  );
  const platformFee = settings?.platform_fee ?? 10.0;
  const sixthEligible = !!(loyalty?.next_is_sixth && subtotal > 1000);

  let discount = 0;
  let fee = baseFee;
  let activePromoLabel: string | null = null;

  if (sixthEligible) {
    discount = Math.round(subtotal * 0.1 * 100) / 100;
    fee = 0;
    activePromoLabel = "LOYAL6TH (10% OFF + Free Delivery)";
  } else if (couponCode === "NIKHIL100" && subtotal >= 499) {
    discount = 100;
    activePromoLabel = "NIKHIL100 (₹100 Voucher)";
  } else if (couponCode === "QUALITY10" && subtotal >= 499) {
    discount = Math.min(120, Math.round(subtotal * 0.1 * 100) / 100);
    activePromoLabel = "QUALITY10 (10% OFF)";
  } else if (couponCode === "FREEDEL" && subtotal >= 699) {
    fee = 0;
    activePromoLabel = "FREEDEL (Free Delivery)";
  }

  const total = Math.max(0, subtotal - discount) + fee + platformFee;

  const place = useMutation({
    mutationFn: (body: OrderCreateBody) => apiPost<Order>("/orders", body),
    onSuccess: (order) => {
      playOrderPlacedSound();
      clear();
      toast.success(
        order.loyalty_reward_unlocked
          ? `Order #${order.number} placed! 🎉 ${order.loyalty_reward_unlocked}`
          : `Order #${order.number} placed! Live tracking active.`,
      );
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: ["loyalty-me"] });
      navigate(`/orders/${order.id}`);
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const detail = (e.body as { detail?: unknown } | null)?.detail;
        if (typeof detail === "string") {
          toast.error(detail);
        } else if (Array.isArray(detail) && detail.length > 0) {
          const first = detail[0] as { msg?: string };
          toast.error(first.msg ?? "Please check your delivery & UPI payment details");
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
    if (phone.replace(/\D/g, "").length < 10) return toast.error("Please add a valid 10-digit phone number");
    const waTenDigits = whatsappNumber.replace(/\D/g, "");
    if (waTenDigits.length !== 10) {
      return toast.error("Please enter a valid 10-digit WhatsApp mobile number (+91)");
    }
    if (address.trim().length < 10) return toast.error("Please add your full delivery address");
    if (utr.trim().length < 6) {
      return toast.error("Please enter your UPI Transaction ID / 12-digit UTR after paying");
    }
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
      whatsapp_number: `91${waTenDigits}`,
      whatsapp_bill_opt_in: whatsappOptIn,
      address,
      note,
      delivery_distance_km: distanceKm,
      customer_lat: customerCoords?.lat,
      customer_lng: customerCoords?.lng,
      payment_method: "upi",
      payment_app: paymentApp,
      utr: utr.trim(),
      coupon_code: couponCode ?? undefined,
    });
  };

  const closed = settings ? !settings.kitchen_open : false;
  const upiQuery = new URLSearchParams({
    pa: upiId,
    pn: settings?.upi_name || BRAND_NAME,
    am: total.toFixed(2),
    cu: "INR",
    tn: `${BRAND_NAME} Order`,
  }).toString();
  const upiUri = `upi://pay?${upiQuery}`;
  const dynamicQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(upiUri)}`;

  const copyUpiId = async () => {
    hapticSuccess();
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      toast.success(`Copied ${upiId}`);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.info(`UPI ID: ${upiId}`);
    }
  };

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo className="size-12 rounded-xl border border-primary/40 shadow-md" />
            <div>
              <h1 className="font-heading text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Online UPI Checkout
              </h1>
              <p className="text-xs text-muted-foreground">
                100% digital payments via Paytm, Google Pay &amp; PhonePe
              </p>
            </div>
          </div>
          <a
            href={settings?.location_url || KITCHEN_LOCATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:border-primary"
          >
            <MapPin className="size-3.5 text-primary" />
            View Kitchen on Google Maps
            <ExternalLink className="size-3 text-muted-foreground" />
          </a>
        </div>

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
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_410px]">
            {/* Delivery + Online UPI Payment */}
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
                    <Label htmlFor="co-phone">Calling Phone</Label>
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
                    <Label htmlFor="co-whatsapp">
                      WhatsApp Mobile Number (for Itemized Bill &amp; Live Tracking){" "}
                      <span className="text-primary">*</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-10 shrink-0 items-center rounded-xl border border-border bg-secondary px-3 font-mono text-sm font-semibold text-foreground">
                        +91
                      </span>
                      <Input
                        id="co-whatsapp"
                        value={whatsappNumber}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setWhatsappNumber(digits);
                          setTouchedWhatsapp(true);
                        }}
                        placeholder="10-digit WhatsApp mobile number"
                        inputMode="numeric"
                        maxLength={10}
                        data-testid="checkout-input-whatsapp"
                      />
                    </div>
                    <label className="mt-1 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <Checkbox
                        checked={whatsappOptIn}
                        onCheckedChange={(v) => setWhatsappOptIn(v === true)}
                        data-testid="checkout-whatsapp-optin"
                      />
                      <span>Send my itemized bill &amp; live updates on WhatsApp.</span>
                    </label>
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

                  {/* Location-Based Dynamic Distance & Delivery Fee Pin */}
                  <div className="space-y-3 rounded-2xl border border-primary/25 bg-secondary/35 p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <MapPin className="size-3.5 text-primary" />
                          Location &amp; Distance Pricing
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          0–2 km: ₹25 · Above 2 km: +₹10/km from {KITCHEN_ORIGIN.label}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="tabular-nums rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold text-emerald-400"
                          data-testid="checkout-distance-badge"
                        >
                          {distanceKm.toFixed(1)} km · ₹{baseFee} Delivery
                        </span>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={locatingGps}
                          className="gap-1 rounded-full"
                          data-testid="checkout-gps-btn"
                          onClick={() => {
                            if (!navigator.geolocation) {
                              toast.error("GPS unavailable — select an area pin or adjust distance");
                              return;
                            }
                            setLocatingGps(true);
                            navigator.geolocation.getCurrentPosition(
                              (pos) => {
                                const km = haversineKm(
                                  settings?.origin_lat ?? KITCHEN_ORIGIN.lat,
                                  settings?.origin_lng ?? KITCHEN_ORIGIN.lng,
                                  pos.coords.latitude,
                                  pos.coords.longitude,
                                );
                                setCustomerCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                                setDistanceKm(Math.min(15, Math.max(0.5, km)));
                                setSelectedPinLabel("Live GPS");
                                setLocatingGps(false);
                                toast.success(`Detected ${km.toFixed(1)} km from kitchen`);
                              },
                              () => {
                                setLocatingGps(false);
                                toast.info("Could not read GPS — choose a quick area pin or slider");
                              },
                              { timeout: 6000 },
                            );
                          }}
                        >
                          <LocateFixed className="size-3.5 text-primary" />
                          {locatingGps ? "Locating..." : "Use GPS"}
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {DELIVERY_AREA_PINS.map((pin) => (
                        <button
                          key={pin.label}
                          type="button"
                          onClick={() => {
                            hapticTap(8);
                            setDistanceKm(pin.distanceKm);
                            setCustomerCoords({ lat: pin.lat, lng: pin.lng });
                            setSelectedPinLabel(pin.label);
                          }}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all",
                            selectedPinLabel === pin.label
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {pin.label} ({pin.distanceKm} km)
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Adjust delivery pin distance</span>
                        <span className="tabular-nums font-mono">{distanceKm.toFixed(1)} km</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={12}
                        step={0.1}
                        value={distanceKm}
                        onChange={(e) => {
                          setDistanceKm(Number(e.target.value));
                          setCustomerCoords(null);
                          setSelectedPinLabel("Custom Pin");
                        }}
                        aria-label="Delivery distance in kilometers"
                        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border accent-primary"
                        data-testid="checkout-distance-slider"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Online-only UPI & Paytm QR Card */}
              <Card className="rounded-[24px] border-primary/30 bg-card shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 font-heading text-lg">
                      <ShieldCheck className="size-5 text-emerald-500" />
                      Scan &amp; Pay via UPI (Online Only)
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Pay exact total using Paytm, Google Pay, or PhonePe and enter your UTR/Ref below.
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid items-center gap-5 sm:grid-cols-[200px_1fr]">
                    {/* Paytm QR Display (106685.jpg with dynamic scannable UPI QR fallback) */}
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-white p-3 text-zinc-900 shadow-inner">
                      <img
                        src={qrFallback ? dynamicQrUrl : OFFICIAL_QR_PRIMARY}
                        alt={`Paytm UPI QR code for ${upiId}`}
                        onError={() => {
                          if (!qrFallback) setQrFallback(true);
                        }}
                        className="size-44 rounded-xl object-contain"
                        data-testid="checkout-upi-qr"
                      />
                      <span className="font-mono text-[10px] font-bold tracking-wide text-zinc-700">
                        PAYTM / UPI ACCEPTED
                      </span>
                    </div>

                    <div className="space-y-4">
                      {/* One-tap Copy UPI ID */}
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Official Kitchen UPI ID</Label>
                        <div className="flex items-center gap-2 rounded-2xl border border-border bg-secondary/60 px-3 py-2">
                          <span className="min-w-0 flex-1 truncate font-mono text-sm font-bold text-foreground" data-testid="checkout-upi-id">
                            {upiId}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void copyUpiId()}
                            className="shrink-0 gap-1.5 rounded-full"
                            data-testid="copy-upi-button"
                          >
                            {copiedUpi ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                            {copiedUpi ? "Copied" : "Copy"}
                          </Button>
                        </div>
                      </div>

                      {/* Deep-link App Picker */}
                      <div className="space-y-1.5">
                        <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Smartphone className="size-3.5 text-primary" />
                          Instant Pay with App (pre-fills ₹{total})
                        </Label>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {UPI_APPS.map((app) => (
                            <a
                              key={app.key}
                              href={`${app.scheme}?${upiQuery}`}
                              onClick={() => {
                                hapticTap(10);
                                setPaymentApp(app.key);
                              }}
                              data-testid={`payment-method-${app.key}`}
                              className={cn(
                                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all",
                                paymentApp === app.key
                                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                  : "border-border bg-secondary/40 text-foreground hover:border-primary/50",
                              )}
                            >
                              {app.name}
                              <ExternalLink className="size-3 opacity-75" />
                            </a>
                          ))}
                        </div>
                      </div>

                      {/* Payment Confirmation / UTR Input */}
                      <div className="space-y-1.5">
                        <Label htmlFor="co-utr">
                          Payment Confirmation · 12-digit UTR / UPI Ref ID <span className="text-primary">*</span>
                        </Label>
                        <Input
                          id="co-utr"
                          value={utr}
                          onChange={(e) => setUtr(e.target.value)}
                          placeholder="e.g. 436128945012 (min 6 chars)"
                          data-testid="checkout-input-utr"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Bill + Rewards + Slide to Order */}
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Card className="rounded-[24px] border-border bg-card shadow-xl">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="font-heading text-lg">Your bill</CardTitle>
                  <BrandLogo className="size-8 rounded-full border border-border" />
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

                  {subtotal > 1000 && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-500 dark:text-amber-300">
                      <Crown className="size-4 shrink-0" />
                      <span>
                        {sixthEligible
                          ? "6th Order VIP Reward active: 10% OFF + Free Delivery!"
                          : "Order above ₹1,000 unlocks a Nikhil's Cloud Kitchen ₹100 Voucher!"}
                      </span>
                    </div>
                  )}

                  {activePromoLabel && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">
                      <span>Applied: {activePromoLabel}</span>
                      {!sixthEligible && (
                        <button type="button" onClick={() => applyCoupon(null)} className="underline">
                          Remove
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 border-t border-border pt-3 text-sm text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-mono">{inr(subtotal)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-emerald-500">
                        <span>Reward / Coupon Savings</span>
                        <span className="tabular-nums font-mono">−{inr(discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Delivery Fee ({distanceKm.toFixed(1)} km)</span>
                      <span className="tabular-nums font-mono">{fee === 0 ? "FREE" : inr(fee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform &amp; App Maintenance Fee</span>
                      <span className="tabular-nums font-mono">₹{platformFee.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                      <span>Total Payable (UPI)</span>
                      <span data-testid="checkout-total">
                        <AnimatedPrice value={total} shine className="text-xl" />
                      </span>
                    </div>
                  </div>

                  <SlideToOrder
                    label={`Slide to confirm UPI order · ${inr(total)}`}
                    disabled={closed}
                    isPending={place.isPending}
                    onSlideComplete={submit}
                  />

                  <a
                    href={`https://wa.me/${(settings?.kitchen_whatsapp || "918309355542").replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Hi ${BRAND_NAME}!\nOnline UPI Order:\n${lines
                        .map((l) => `${l.qty}x ${l.item.name}${l.variant ? ` (${l.variant})` : ""} - ₹${l.unitPrice * l.qty}`)
                        .join("\n")}\nItem Total: ₹${subtotal}${discount > 0 ? ` - Discount: ₹${discount}` : ""} + Delivery: ₹${fee} + Platform & App Maintenance Fee: ₹${platformFee.toFixed(2)} = Grand Total: ₹${total}\nUPI Ref/UTR: ${utr || "Pending"}\nName: ${name || "Customer"}\nPhone: ${phone || "-"}\nWhatsApp: +91${whatsappNumber || "-"}\nAddress: ${address || "-"}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-2.5 text-xs font-semibold text-emerald-500 transition-colors hover:bg-[#25D366]/20"
                    data-testid="checkout-whatsapp-dispatch"
                  >
                    Send Order &amp; UTR on WhatsApp ({settings?.admin_phone || "8309355542"})
                  </a>

                  <p className="text-center text-xs text-muted-foreground">
                    Admin alerts: {settings?.admin_phone || "8309355542"} · Support &amp; Catering: {settings?.support_phone || "7337331372"}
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
