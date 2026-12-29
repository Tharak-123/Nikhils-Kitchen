import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  Bike,
  ChefHat,
  LogIn,
  MapPin,
  Menu as MenuIcon,
  Moon,
  Phone,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sun,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AppShow, AppSignInButton, AppUserButton, useAppAuth } from "@/components/auth/ClerkAuthProvider";
import AnimatedPrice from "@/components/AnimatedPrice";
import BrandLogo from "@/components/BrandLogo";
import CartDrawer from "@/components/CartDrawer";
import { useHiluxScroll } from "@/components/HiluxMobileKitchen";
import { usePortalIntro } from "@/components/PortalIntroController";
import { useCart } from "@/components/CartContext";
import { apiGet } from "@/lib/api";
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CALL_DEVELOPER_DISPLAY,
  CALL_DEVELOPER_TEL,
  KITCHEN_LOCATION_URL,
  SUPPORT_PHONE_DISPLAY,
} from "@/lib/brand";
import { hapticTap } from "@/lib/haptics";
import { useSoundMuted } from "@/lib/soundEffects";
import { useTheme } from "@/lib/theme";
import { useMe } from "@/lib/useMe";
import type { KitchenSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

interface NavLink_ {
  to: string;
  label: string;
  icon: typeof Bike;
  testid: string;
  show: (role?: string) => boolean;
}

const LINKS: NavLink_[] = [
  { to: "/menu", label: "Menu", icon: UtensilsCrossed, testid: "nav-link-menu", show: () => true },
  { to: "/orders", label: "My orders", icon: ShoppingBag, testid: "nav-link-orders", show: (r) => r !== undefined },
  { to: "/admin", label: "Kitchen HQ", icon: ChefHat, testid: "nav-link-admin", show: (r) => r === "admin" },
  { to: "/delivery", label: "Deliveries", icon: Bike, testid: "nav-link-delivery", show: (r) => r === "admin" || r === "partner" },
  { to: "/delivery/register", label: "Ride With Us", icon: Bike, testid: "nav-link-delivery-register", show: (r) => r !== "admin" && r !== "partner" },
];

export default function NavigationHeader() {
  const navigate = useNavigate();
  const { isSignedIn } = useAppAuth();
  const { role } = useMe();
  const { count, subtotal, lastAddedAt } = useCart();
  const { theme, toggleTheme } = useTheme();
  const [soundMuted, toggleSoundMuted] = useSoundMuted();
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDriving, triggerDrive } = useHiluxScroll();
  const { activePortal, replayCurrentIntro } = usePortalIntro();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const effectiveEta = (settings?.eta_minutes ?? 35) + (settings?.busy_mode ? 10 : 0);

  return (
    <header className="ios-glass sticky top-0 z-50 border-b border-border/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2.5 px-4 sm:px-6">
        {/* Brand — clicking logo triggers the Mobile Kitchen Hilux drive down to footer */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            disabled={isDriving}
            onClick={() => triggerDrive("down")}
            data-testid="header-hilux-logo-btn"
            title="Tap to drive the Mobile Kitchen Hilux down!"
            aria-label="Scroll to bottom with Nikhil's Mobile Cloud Kitchen Hilux"
            className="cursor-pointer rounded-xl transition-transform hover:scale-105 active:scale-95 disabled:opacity-80"
          >
            <BrandLogo className="size-10 rounded-xl border border-primary/40 shadow-lg shadow-primary/20" />
          </button>
          <Link to="/" className="hidden flex-col leading-none sm:flex" data-testid="nav-brand-link">
            <span className="font-heading text-sm font-bold tracking-tight text-foreground">{BRAND_NAME}</span>
            <span className="text-[10px] text-muted-foreground">
              {BRAND_TAGLINE} · Catering {settings?.support_phone || SUPPORT_PHONE_DISPLAY}
            </span>
          </Link>
        </div>

        {/* Kitchen status pill */}
        {settings && (
          <span
            className={cn(
              "tabular-nums hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:flex",
              settings.kitchen_open
                ? settings.busy_mode
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : "border-destructive/30 bg-destructive/10 text-destructive",
            )}
            data-testid="nav-kitchen-status"
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                settings.kitchen_open
                  ? settings.busy_mode
                    ? "bg-amber-500 animate-pulse"
                    : "bg-emerald-500 animate-pulse"
                  : "bg-destructive",
              )}
            />
            {settings.kitchen_open
              ? `${settings.busy_mode ? "Busy" : "Open"} · ~${effectiveEta} min`
              : "Kitchen closed"}
          </span>
        )}

        {/* Desktop nav */}
        <nav className="ml-2 hidden items-center gap-1 lg:flex">
          {LINKS.filter((l) => l.show(isSignedIn ? role : undefined)).map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              data-testid={l.testid}
              className={({ isActive }) =>
                cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          {/* Replay Portal Intro */}
          {activePortal && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="inline-flex h-8 gap-1.5 rounded-full border border-border/60 bg-secondary/40 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              onClick={() => {
                hapticTap(8);
                replayCurrentIntro();
              }}
              data-testid="nav-replay-intro-btn"
              title="Replay Portal Intro Animation"
            >
              <RotateCcw className="size-3.5 text-amber-400" />
              <span className="hidden sm:inline">Replay Intro</span>
            </Button>
          )}

          {/* Sound Mute / Unmute toggle */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => {
              hapticTap(8);
              toggleSoundMuted();
            }}
            data-testid="nav-sound-toggle"
            aria-label={soundMuted ? "Unmute sound effects" : "Mute sound effects"}
            title={soundMuted ? "Sound muted (tap to unmute)" : "Sound effects on"}
          >
            {soundMuted ? (
              <VolumeX className="size-4 text-muted-foreground" />
            ) : (
              <Volume2 className="size-4 text-primary" />
            )}
          </Button>

          {/* Light / Dark mode toggle */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={toggleTheme}
            data-testid="nav-theme-toggle"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
          </Button>

          {/* Cart */}
          <motion.div
            key={lastAddedAt}
            animate={lastAddedAt > 0 ? { scale: [1, 1.2, 0.96, 1] } : undefined}
            transition={{ type: "spring", stiffness: 450, damping: 20 }}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative rounded-full"
              onClick={() => {
                hapticTap(10);
                setCartOpen(true);
              }}
              data-testid="nav-cart-button"
              aria-label="Open your plate"
            >
              <ShoppingCart className="size-5" />
              {count > 0 && (
                <motion.span
                  key={count}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 26 }}
                  className="tabular-nums absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-primary font-mono text-[10px] font-bold text-primary-foreground"
                  data-testid="nav-cart-count"
                >
                  {count}
                </motion.span>
              )}
            </Button>
          </motion.div>

          {/* Auth */}
          <AppShow when="signed-out">
            <span data-testid="nav-signin-button">
              <AppSignInButton>
                <button type="button" className={buttonVariants({ size: "sm", variant: "default" }) + " rounded-full"}>
                  <LogIn className="size-4" />
                  Sign in
                </button>
              </AppSignInButton>
            </span>
          </AppShow>
          <AppShow when="signed-in">
            <span data-testid="nav-user-button">
              <AppUserButton />
            </span>
          </AppShow>

          {/* Mobile menu */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full lg:hidden"
                  data-testid="nav-mobile-menu"
                  aria-label="Open navigation"
                />
              }
            >
              <MenuIcon className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="border-r border-border bg-background">
              <SheetHeader>
                <div className="flex items-center gap-2.5">
                  <BrandLogo className="size-9 rounded-full border border-primary/40" />
                  <SheetTitle className="font-heading text-left">{BRAND_NAME}</SheetTitle>
                </div>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4">
                {LINKS.filter((l) => l.show(isSignedIn ? role : undefined)).map((l) => (
                  <button
                    type="button"
                    key={l.to}
                    onClick={() => {
                      hapticTap(10);
                      setMenuOpen(false);
                      navigate(l.to);
                    }}
                    data-testid={`${l.testid}-mobile`}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-foreground hover:bg-secondary"
                  >
                    <l.icon className="size-4 text-primary" />
                    {l.label}
                  </button>
                ))}
              </nav>

              <div className="mt-4 space-y-2 border-t border-border px-4 pt-4 text-xs">
                <a
                  href={settings?.location_url || KITCHEN_LOCATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 font-medium text-foreground hover:border-primary"
                >
                  <MapPin className="size-4 text-primary" />
                  View on Google Maps / Directions
                </a>
                <a
                  href={CALL_DEVELOPER_TEL}
                  className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 font-medium text-foreground hover:border-primary"
                  data-testid="sidebar-call-developer"
                >
                  <Phone className="size-4 text-emerald-500" />
                  Call Developer · {CALL_DEVELOPER_DISPLAY}
                </a>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />

      {/* Floating mini-cart pill (mobile) */}
      {count > 0 && !cartOpen && (
        <motion.button
          key={`pill-${lastAddedAt}`}
          type="button"
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: lastAddedAt > 0 ? [1, 1.06, 1] : 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          onClick={() => {
            hapticTap(10);
            setCartOpen(true);
          }}
          data-testid="floating-cart-pill"
          className="fixed inset-x-4 bottom-4 z-40 flex items-center justify-between gap-3 rounded-full border border-white/15 bg-primary px-5 py-3 text-primary-foreground shadow-2xl shadow-primary/35 lg:hidden"
        >
          <span className="tabular-nums flex items-center gap-2 text-sm font-semibold">
            <ShoppingCart className="size-4" />
            {count} item{count > 1 ? "s" : ""}
          </span>
          <span className="flex items-center gap-1.5 font-mono font-semibold">
            <AnimatedPrice value={subtotal} className="text-primary-foreground" /> · View plate
          </span>
        </motion.button>
      )}
    </header>
  );
}
