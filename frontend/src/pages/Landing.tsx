import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useScroll, useTransform } from "motion/react";
import { Bike, ChefHat, ExternalLink, MapPin, Phone, Radar, UtensilsCrossed } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import BrandLogo from "@/components/BrandLogo";
import DeveloperSheet from "@/components/DeveloperSheet";
import DishBottomSheet from "@/components/DishBottomSheet";
import LiveActivityPill from "@/components/LiveActivityPill";
import RewardsSection from "@/components/RewardsSection";
import TiltFoodCard from "@/components/TiltFoodCard";
import WhatsAppButton from "@/components/WhatsAppButton";
import NavigationHeader from "@/components/NavigationHeader";
import { DEVELOPER_CONFIG } from "@/data/developerConfig";
import { apiGet } from "@/lib/api";
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CALL_DEVELOPER_DISPLAY,
  CALL_DEVELOPER_TEL,
  KITCHEN_LOCATION_URL,
} from "@/lib/brand";
import { hapticTap } from "@/lib/haptics";
import { waLink } from "@/lib/whatsapp";
import type { KitchenSettings, MenuItem } from "@/lib/types";

const HERO_IMG = "https://images.unsplash.com/photo-1654922207993-2952fec328ae?auto=format&fit=crop&w=1200&q=80";
const RIDER_IMG = "https://images.unsplash.com/photo-1617347454431-f49d7ff5c3b1?auto=format&fit=crop&w=1200&q=80";

const MARQUEE = "DUM BIRYANI · TANDOOR · BUTTER CHICKEN · KEBABS · PANEER MAKHANI · GULAB JAMUN · KASHMIRI PULAO · SEEKH · ";

const STEPS = [
  { icon: UtensilsCrossed, title: "Build your plate", text: "Browse 97 dishes with live previews, customize spice & add-ons, and pay online via Paytm, GPay, or PhonePe." },
  { icon: ChefHat, title: "We cook & confirm", text: "The kitchen accepts your order in seconds — watch live flame stages and get WhatsApp updates." },
  { icon: Radar, title: "Track it home", text: "Follow your Live Activity card from tandoor to doorstep, and chat with your rider on WhatsApp." },
];

export default function Landing() {
  const { scrollY } = useScroll();
  const yA = useTransform(scrollY, [0, 600], [0, 90]);
  const yB = useTransform(scrollY, [0, 600], [0, -70]);
  const yC = useTransform(scrollY, [0, 600], [0, 40]);

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [devSheetOpen, setDevSheetOpen] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });
  const { data: menu } = useQuery({
    queryKey: ["menu"],
    queryFn: () => apiGet<MenuItem[]>("/menu"),
    staleTime: 60_000,
  });

  const specials = (menu ?? []).filter((m) => m.is_special && m.is_available).slice(0, 4);
  const kitchenName = settings?.kitchen_name ?? "Nikhil's Cloud Kitchen";
  const effectiveEta = (settings?.eta_minutes ?? 35) + (settings?.busy_mode ? 10 : 0);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />

      {/* ── 3D layered hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 right-0 size-[36rem] rounded-full bg-primary/15 blur-[140px]" />
        <div className="pointer-events-none absolute bottom-0 left-0 size-96 rounded-full bg-orange-500/10 blur-[120px]" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div className="space-y-6">
            {/* Fresh-Out-of-the-Kitchen Live Ticker */}
            <LiveActivityPill settings={settings} menu={menu} />

            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-500 dark:text-amber-300">
              <span>🔥 Nikhil&apos;s Signature Biryani @ ₹99</span>
              <span className="opacity-50">·</span>
              <span>Quality Matters...</span>
            </div>

            <h1 className="font-heading text-5xl font-black leading-[1.02] tracking-tight text-foreground sm:text-6xl">
              Quality Matters.
              <br />
              <span className="bg-gradient-to-r from-primary via-orange-500 to-amber-500 bg-clip-text text-transparent">
                Biryani @ ₹99.
              </span>
              <br />
              At your door.
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              {settings?.tagline ?? "Quality Matters... · Nikhil's Signature Biryani @ ₹99"} — 97 freshly prepared biryanis, starters, tandoori &amp; curries with flat ₹{settings?.delivery_fee ?? 45} delivery.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/menu" className={buttonVariants({ size: "lg" }) + " rounded-full px-8 shadow-lg shadow-primary/25"} data-testid="hero-cta-menu">
                Explore 97+ dishes
              </Link>
              <WhatsAppButton
                href={waLink(settings?.kitchen_whatsapp || "918309355542", `Hi ${kitchenName}! I'd like to place an order 🍽️`)}
                testid="whatsapp-order-cta"
                className="rounded-full px-5 py-2.5"
              >
                WhatsApp ({settings?.admin_phone || "8309355542"})
              </WhatsAppButton>
              <a
                href={`tel:${settings?.support_phone || "7337331372"}`}
                className={buttonVariants({ variant: "outline", size: "lg" }) + " rounded-full px-5"}
              >
                📞 {settings?.support_phone || "7337331372"} · Catering
              </a>
            </div>
            <div className="flex flex-wrap gap-4 pt-4">
              {[
                { v: `~${effectiveEta}`, l: "min delivery" },
                { v: "4.8★", l: "customer rating" },
                { v: "100%", l: "hygiene rated" },
              ].map((s, i) => (
                <motion.div
                  key={s.l}
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: i * 0.6 }}
                  className="ios-glass rounded-2xl border border-border px-4 py-3 shadow-lg"
                >
                  <p className="tabular-nums font-mono text-xl font-bold text-primary">{s.v}</p>
                  <p className="text-[11px] text-muted-foreground">{s.l}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Parallax dish stack */}
          <div className="relative hidden h-[480px] select-none md:block" style={{ perspective: "1200px" }}>
            <motion.div style={{ y: yA, rotate: -6 }} className="absolute left-0 top-6 w-3/5 overflow-hidden rounded-3xl border border-border shadow-2xl will-change-transform">
              <img src={HERO_IMG} alt="Chef cooking on live flame" className="h-64 w-full object-cover" />
            </motion.div>
            <motion.div style={{ y: yB, rotate: 5 }} className="absolute right-0 top-32 w-3/5 overflow-hidden rounded-3xl border border-border shadow-2xl will-change-transform">
              <img
                src={specials[0]?.image_url ?? "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=900&q=80"}
                alt="Signature dish"
                className="h-56 w-full object-cover"
              />
            </motion.div>
            <motion.div
              style={{ y: yC }}
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              className="glass absolute bottom-4 left-8 rounded-2xl px-5 py-4 shadow-2xl will-change-transform"
            >
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Bike className="size-4 text-emerald-500" /> Live WhatsApp dispatch
              </p>
              <p className="text-xs text-muted-foreground">rider pings you the moment food leaves</p>
            </motion.div>
          </div>
        </div>

        {/* Marquee */}
        <div className="overflow-hidden border-y border-border bg-secondary/40 py-3">
          <div className="animate-marquee w-max whitespace-nowrap font-mono text-xs tracking-[0.2em] text-primary/75">
            {MARQUEE + MARQUEE}
          </div>
        </div>
      </section>

      {/* ── Chef's specials ─────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Tonight&apos;s specials</p>
            <h2 className="mt-1 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Straight off the coals
            </h2>
          </div>
          <Link to="/menu" className={buttonVariants({ variant: "outline", size: "sm" }) + " shrink-0 rounded-full"} data-testid="home-view-full-menu">
            Full menu →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {specials.length === 0
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
              ))
            : specials.map((item) => (
                <TiltFoodCard key={item.id} item={item} onSelect={setSelectedDish} />
              ))}
        </div>
      </section>

      {/* ── Rewards & Coupons ───────────────────────────────────────── */}
      <RewardsSection />

      {/* ── How it works ────────────────────────────────────────────── */}
      <section className="border-t border-border bg-secondary/25">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-center font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            From our tandoor to your table
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ type: "spring", stiffness: 180, damping: 22, delay: i * 0.1 }}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <s.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">
                  <span className="tabular-nums font-mono text-sm text-primary">0{i + 1}</span> {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Rider CTA ───────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-[#0D0F12]">
          <img src={RIDER_IMG} alt="Delivery partner on a scooter" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D0F12] via-[#0D0F12]/85 to-transparent" />
          <div className="relative max-w-lg space-y-4 p-8 sm:p-12">
            <h2 className="font-heading text-3xl font-bold tracking-tight text-white">Deliver with us</h2>
            <p className="text-sm leading-relaxed text-zinc-300">
              Join the fleet: get assignments on WhatsApp, navigate with one tap, and mark each run delivered in
              seconds. Riders log in to their own live dispatch portal.
            </p>
            <Link to="/sign-up" className={buttonVariants({ variant: "outline" }) + " rounded-full border-white/20 bg-black/40 text-white hover:bg-black/60"} data-testid="home-rider-cta">
              Ride with {kitchenName} →
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-border bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <BrandLogo className="size-11 rounded-full border border-primary/40 shadow-md" />
              <div>
                <p className="font-heading font-semibold text-foreground">
                  {kitchenName} · &quot;{BRAND_TAGLINE}&quot;
                </p>
                <p className="text-xs text-muted-foreground">
                  Support &amp; Catering: {settings?.support_phone || "7337331372"} (Catering Services Available)
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <a
                href={settings?.location_url || KITCHEN_LOCATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="footer-directions-btn"
                className={buttonVariants({ variant: "outline", size: "sm" }) + " gap-1.5 rounded-full"}
              >
                <MapPin className="size-3.5 text-primary" />
                View on Google Maps / Get Directions
                <ExternalLink className="size-3 opacity-70" />
              </a>
              {settings?.kitchen_whatsapp && (
                <WhatsAppButton
                  href={waLink(settings.kitchen_whatsapp, `Hi ${kitchenName}!`)}
                  testid="footer-whatsapp-cta"
                >
                  WhatsApp us
                </WhatsAppButton>
              )}
              <Link to="/admin" className="text-xs text-muted-foreground hover:text-foreground" data-testid="footer-admin-link">
                Kitchen HQ
              </Link>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center gap-3 border-t border-border/60 pt-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</span>
              <a
                href={CALL_DEVELOPER_TEL}
                data-testid="footer-call-developer"
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
              >
                <Phone className="size-3 text-emerald-500" />
                Call Developer / Tech Support: {CALL_DEVELOPER_DISPLAY}
              </a>
            </div>
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              transition={{
                opacity: { duration: 0.8, ease: [0.32, 0.72, 0, 1] },
                y: { duration: 0.8, ease: [0.32, 0.72, 0, 1] },
                scale: { type: "spring", stiffness: 360, damping: 24 },
              }}
              onClick={() => {
                hapticTap(10);
                setDevSheetOpen(true);
              }}
              data-testid="footer-developer-credit"
              className="group relative inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/70 px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-[20px] transition-colors hover:border-amber-500/40 hover:text-foreground will-change-transform"
            >
              <span className="pointer-events-none absolute -inset-1 -z-10 rounded-full bg-gradient-to-r from-[#DC2626]/0 via-[#F59E0B]/0 to-[#DC2626]/0 opacity-0 blur-md transition-opacity duration-300 group-hover:from-[#DC2626]/30 group-hover:via-[#F59E0B]/25 group-hover:to-[#DC2626]/30 group-hover:opacity-100" />
              <span>Engineered with ❤️ by {DEVELOPER_CONFIG.shortName}</span>
            </motion.button>
          </div>
        </div>
      </footer>

      <DishBottomSheet item={selectedDish} onClose={() => setSelectedDish(null)} />
      <DeveloperSheet open={devSheetOpen} onClose={() => setDevSheetOpen(false)} />
    </div>
  );
}
