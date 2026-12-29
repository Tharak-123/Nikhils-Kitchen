import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import BrandLogo from "@/components/BrandLogo";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { hapticTap } from "@/lib/haptics";
import {
  initAudioUnlockOnFirstTap,
  playPortalIntroAudio,
  type IntroSoundVariant,
} from "@/utils/introAudio";

export type PortalKind = IntroSoundVariant;

interface PortalIntroContextValue {
  activePortal: PortalKind | null;
  routePortal: PortalKind | null;
  replayCurrentIntro: () => void;
}

const PortalIntroContext = createContext<PortalIntroContextValue | null>(null);

export function usePortalIntro(): PortalIntroContextValue {
  const ctx = useContext(PortalIntroContext);
  return ctx ?? { activePortal: null, routePortal: null, replayCurrentIntro: () => {} };
}

function portalForPath(pathname: string): PortalKind | null {
  if (pathname.startsWith("/admin") || pathname.startsWith("/kitchen")) return "kitchen";
  if (pathname.startsWith("/delivery")) return "scooter";
  if (pathname === "/" || pathname.startsWith("/menu")) return "wood-fire";
  return null;
}

const PORTAL_META: Record<PortalKind, { badge: string; headline: string; sub: string }> = {
  "wood-fire": {
    badge: "Charcoal Dum · Live Aromas",
    headline: BRAND_NAME,
    sub: `${BRAND_TAGLINE} · Handi Dum Opening Fresh`,
  },
  kitchen: {
    badge: "Kitchen HQ · Floorplan Online",
    headline: "Kitchen Command",
    sub: "Burners Lit · Ticket Printer Armed",
  },
  scooter: {
    badge: "Fleet Dispatch · Express",
    headline: "Rider Express Portal",
    sub: "Hot Food Box Loaded · Ready to Roll",
  },
};

const EMBER_SPARKS = [
  { x: -34, dur: 1.5, delay: 0.05 },
  { x: -18, dur: 1.2, delay: 0.25 },
  { x: -4, dur: 1.4, delay: 0.12 },
  { x: 10, dur: 1.3, delay: 0.34 },
  { x: 26, dur: 1.6, delay: 0.18 },
  { x: 38, dur: 1.25, delay: 0.42 },
];

/** Customer Menu Portal: Dark Copper Handi over crackling embers with lifting lid & aromatic steam ribbons. */
function WoodFireHandiVisual() {
  return (
    <div className="relative flex size-56 items-center justify-center">
      {/* Saffron glow halo */}
      <div className="pointer-events-none absolute inset-4 rounded-full bg-amber-500/20 blur-2xl" />

      {/* Aromatic flowing steam ribbons + saffron scent waves */}
      <svg
        viewBox="0 0 220 220"
        className="size-56 drop-shadow-[0_14px_30px_rgba(0,0,0,0.75)]"
      >
        <defs>
          <linearGradient id="handiCopper" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="45%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
          <linearGradient id="steamGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Rising Bezier steam ribbons */}
        <motion.path
          d="M 88 94 Q 72 66 94 42 Q 112 22 92 6"
          fill="none"
          stroke="url(#steamGrad)"
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0, y: 12 }}
          animate={{ pathLength: 1, opacity: [0, 0.9, 0.4], y: -14 }}
          transition={{ duration: 1.7, delay: 0.55, ease: "easeOut" }}
        />
        <motion.path
          d="M 112 92 Q 130 62 108 38 Q 92 18 114 4"
          fill="none"
          stroke="url(#steamGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0, y: 12 }}
          animate={{ pathLength: 1, opacity: [0, 0.95, 0.35], y: -16 }}
          transition={{ duration: 1.75, delay: 0.65, ease: "easeOut" }}
        />
        <motion.path
          d="M 134 96 Q 148 68 128 46 Q 112 26 132 10"
          fill="none"
          stroke="url(#steamGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0, y: 10 }}
          animate={{ pathLength: 1, opacity: [0, 0.85, 0.3], y: -12 }}
          transition={{ duration: 1.65, delay: 0.72, ease: "easeOut" }}
        />

        {/* Wood-fire glowing embers beneath Handi */}
        <ellipse cx="110" cy="176" rx="58" ry="12" fill="#450A0A" />
        <motion.ellipse
          cx="110"
          cy="174"
          rx="48"
          ry="8"
          fill="#EA580C"
          animate={{ opacity: [0.65, 1, 0.7], scaleX: [0.95, 1.05, 0.97] }}
          transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.ellipse
          cx="110"
          cy="172"
          rx="32"
          ry="5"
          fill="#FBBF24"
          animate={{ opacity: [0.75, 1, 0.8] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Brass Handi Pot Body */}
        <path
          d="M 54 114 Q 44 166 110 168 Q 176 166 166 114 L 154 102 L 66 102 Z"
          fill="url(#handiCopper)"
          stroke="#FDE68A"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        {/* Rim & Saffron glow inside pot when lid lifts */}
        <ellipse cx="110" cy="102" rx="46" ry="9" fill="#92400E" stroke="#FBBF24" strokeWidth="1.5" />
        <ellipse cx="110" cy="102" rx="38" ry="6" fill="#F59E0B" opacity="0.6" />

        {/* Lifting Handi Lid */}
        <motion.g
          initial={{ y: 0, rotate: 0 }}
          animate={{ y: -28, rotate: -9 }}
          transition={{ duration: 1.15, delay: 0.52, ease: [0.32, 0.72, 0, 1] }}
          style={{ transformOrigin: "110px 98px" }}
        >
          <path d="M 62 100 Q 110 72 158 100 Z" fill="url(#handiCopper)" stroke="#FEF3C7" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="110" cy="80" r="6" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
        </motion.g>
      </svg>

      {/* Crackling rising ember sparks */}
      {EMBER_SPARKS.map((sp, i) => (
        <motion.span
          key={i}
          initial={{ x: sp.x, y: 66, scale: 0.4, opacity: 0 }}
          animate={{ y: [-6, -78], opacity: [0, 1, 0], scale: [0.5, 1.2, 0.3] }}
          transition={{ duration: sp.dur, delay: sp.delay, repeat: Infinity, ease: "easeOut" }}
          className="pointer-events-none absolute size-2 rounded-full bg-amber-400 shadow-[0_0_8px_#F59E0B]"
        />
      ))}
    </div>
  );
}

/** Kitchen HQ Portal: Isometric cloud kitchen floorplan assembling with burners igniting & ticket printer slip. */
function KitchenFloorplanVisual() {
  return (
    <div className="relative flex size-56 items-center justify-center">
      <div className="pointer-events-none absolute inset-4 rounded-full bg-primary/20 blur-2xl" />
      <svg viewBox="0 0 220 220" className="size-56 drop-shadow-[0_14px_30px_rgba(0,0,0,0.75)]">
        {/* Isometric Kitchen Floor Tile */}
        <motion.polygon
          points="110,46 196,94 110,144 24,94"
          fill="#18181B"
          stroke="#52525B"
          strokeWidth="2"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 280, damping: 22 }}
        />

        {/* Stainless Prep Counter */}
        <motion.g
          initial={{ y: -18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 260, damping: 20 }}
        >
          <polygon points="46,96 108,62 134,76 72,110" fill="#27272A" stroke="#71717A" strokeWidth="1.5" />
          <polygon points="46,96 72,110 72,124 46,110" fill="#1F2937" />
        </motion.g>

        {/* Twin Gas Burners Igniting Blue -> Amber */}
        {[
          { cx: 118, cy: 102, delay: 0.25 },
          { cx: 146, cy: 116, delay: 0.4 },
        ].map((b, i) => (
          <g key={i}>
            <ellipse cx={b.cx} cy={b.cy} rx="13" ry="7" fill="#09090B" stroke="#71717A" strokeWidth="1.5" />
            <motion.ellipse
              cx={b.cx}
              cy={b.cy - 2}
              rx="9"
              ry="5"
              initial={{ fill: "#38BDF8", scale: 0.2, opacity: 0 }}
              animate={{
                fill: ["#38BDF8", "#F59E0B", "#EF4444", "#F59E0B"],
                scale: [0.2, 1.15, 0.98, 1.05],
                opacity: [0, 1, 0.95, 1],
              }}
              transition={{ duration: 1.2, delay: b.delay, ease: "easeOut" }}
            />
          </g>
        ))}

        {/* Exhaust Steam Above Burners */}
        <motion.path
          d="M 122 86 Q 112 64 128 44 M 148 96 Q 158 72 142 52"
          fill="none"
          stroke="#FDE68A"
          strokeOpacity="0.6"
          strokeWidth="4"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: [0, 0.8, 0.2] }}
          transition={{ duration: 1.3, delay: 0.5 }}
        />

        {/* Thermal Ticket Printer & Sliding Order Slip */}
        <motion.g
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.55, type: "spring", stiffness: 300, damping: 20 }}
        >
          <rect x="64" y="138" width="92" height="34" rx="8" fill="#1F2937" stroke="#DC2626" strokeWidth="2" />
          <motion.g
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: -14, opacity: 1 }}
            transition={{ delay: 1.05, type: "spring", stiffness: 280, damping: 20 }}
          >
            <rect x="80" y="114" width="60" height="34" rx="5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
            <line x1="88" y1="124" x2="128" y2="124" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
            <line x1="88" y1="133" x2="118" y2="133" stroke="#52525B" strokeWidth="2.5" strokeLinecap="round" />
          </motion.g>
        </motion.g>
      </svg>
    </div>
  );
}

/** Delivery Agent Portal: Sleek Red Delivery Scooter with glowing headlight, spinning wheels & hot-food box. */
function ScooterStreakVisual() {
  return (
    <div className="relative flex h-44 w-full max-w-2xl items-center justify-center overflow-hidden">
      {/* Frosted glass road line */}
      <div className="absolute inset-x-4 bottom-8 h-1.5 rounded-full bg-white/15 backdrop-blur-md">
        <motion.div
          initial={{ x: "-30%", opacity: 0.3 }}
          animate={{ x: "110%", opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.75, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-40 rounded-full bg-gradient-to-r from-transparent via-primary to-amber-400"
        />
      </div>

      {/* Red Delivery Scooter streaking left -> center/right with brake tilt */}
      <motion.div
        initial={{ x: "-42vw", scale: 0.85, rotate: 0, opacity: 0.4 }}
        animate={{
          x: ["-42vw", "-4vw", "2vw", "0vw"],
          scale: [0.85, 1.05, 1.0, 1.0],
          rotate: [0, -3, 4, 0],
          opacity: [0.4, 1, 1, 1],
        }}
        transition={{
          duration: 1.85,
          times: [0, 0.65, 0.86, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative flex items-center will-change-transform"
      >
        {/* Trailing exhaust smoke puffs */}
        <div className="mr-1 flex items-center gap-1.5">
          <span className="size-3 animate-ping rounded-full bg-white/55 blur-[2px]" />
          <span className="size-4 animate-pulse rounded-full bg-zinc-300/45 blur-[2px]" />
        </div>

        <svg width="168" height="104" viewBox="0 0 180 110" className="drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)]">
          <defs>
            <linearGradient id="scooterBeam" x1="0" y1="0.5" x2="1" y2="0.5">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Headlight cone */}
          <polygon points="134,34 180,14 180,68 134,46" fill="url(#scooterBeam)" />

          {/* Hot-Food Delivery Box on rear rack */}
          <rect x="20" y="22" width="44" height="36" rx="8" fill="#B91C1C" stroke="#FBBF24" strokeWidth="2" />
          <text x="42" y="44" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900">
            NCK
          </text>

          {/* Sleek crimson scooter body */}
          <path
            d="M 28 62 L 66 56 L 94 74 L 116 74 L 128 36 L 140 36 L 148 76 L 44 82 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="2"
          />
          {/* Seat */}
          <rect x="64" y="48" width="38" height="11" rx="5" fill="#18181B" />
          {/* Handlebar & glowing headlight */}
          <line x1="126" y1="24" x2="138" y2="24" stroke="#E4E4E7" strokeWidth="4" strokeLinecap="round" />
          <circle cx="137" cy="39" r="6" fill="#FEF08A" />

          {/* Spinning Front & Rear Wheels */}
          <motion.g
            animate={{ rotate: 720 }}
            transition={{ duration: 1.6, ease: "easeOut" }}
            style={{ transformOrigin: "44px 86px" }}
          >
            <circle cx="44" cy="86" r="16" fill="#18181B" stroke="#71717A" strokeWidth="3" />
            <line x1="44" y1="73" x2="44" y2="99" stroke="#D4D4D8" strokeWidth="2" />
            <line x1="31" y1="86" x2="57" y2="86" stroke="#D4D4D8" strokeWidth="2" />
          </motion.g>
          <motion.g
            animate={{ rotate: 720 }}
            transition={{ duration: 1.6, ease: "easeOut" }}
            style={{ transformOrigin: "138px 86px" }}
          >
            <circle cx="138" cy="86" r="16" fill="#18181B" stroke="#71717A" strokeWidth="3" />
            <line x1="138" y1="73" x2="138" y2="99" stroke="#D4D4D8" strokeWidth="2" />
            <line x1="125" y1="86" x2="151" y2="86" stroke="#D4D4D8" strokeWidth="2" />
          </motion.g>
        </svg>
      </motion.div>
    </div>
  );
}

/**
 * Orchestrates 1.8–2.4s non-blocking GPU cinematic portal entry intros with
 * "Tap to Skip", header "Replay Intro" support, and prefers-reduced-motion compliance.
 */
export function PortalIntroProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [activePortal, setActivePortal] = useState<PortalKind | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    initAudioUnlockOnFirstTap();
  }, []);

  const launchIntro = useCallback((portal: PortalKind, forced = false) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setActivePortal(null);
      return;
    }
    const key = `nk_intro_seen_${portal}_v1`;
    if (!forced) {
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        // ignore storage block
      }
    }
    setActivePortal(portal);
    setNonce((n) => n + 1);
    playPortalIntroAudio(portal);
  }, []);

  useEffect(() => {
    const p = portalForPath(pathname);
    if (p) launchIntro(p, false);
  }, [pathname, launchIntro]);

  useEffect(() => {
    if (!activePortal) return;
    const t = setTimeout(() => setActivePortal(null), 2100);
    return () => clearTimeout(t);
  }, [activePortal, nonce]);

  const replayCurrentIntro = useCallback(() => {
    const target = portalForPath(pathname) ?? "wood-fire";
    hapticTap(10);
    launchIntro(target, true);
  }, [pathname, launchIntro]);

  const routePortal = useMemo(() => portalForPath(pathname), [pathname]);

  const ctxValue = useMemo(
    () => ({ activePortal, routePortal, replayCurrentIntro }),
    [activePortal, routePortal, replayCurrentIntro],
  );

  const meta = activePortal ? PORTAL_META[activePortal] : null;

  return (
    <PortalIntroContext.Provider value={ctxValue}>
      {children}

      <AnimatePresence>
        {activePortal && meta && (
          <motion.div
            key={`${activePortal}-${nonce}`}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-0 z-[130] flex flex-col items-center justify-center gap-4 bg-[#0A0B0E]/95 px-6 text-white backdrop-blur-2xl"
            data-testid={`portal-intro-${activePortal}`}
          >
            {/* Subtle top-right Tap to Skip pill */}
            <button
              type="button"
              onClick={() => {
                hapticTap(8);
                setActivePortal(null);
              }}
              data-testid="intro-tap-to-skip"
              className="absolute right-5 top-5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-md transition-colors hover:bg-white/20"
            >
              Tap to Skip →
            </button>

            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              className="flex w-full max-w-2xl flex-col items-center gap-4 text-center"
            >
              <div className="flex items-center gap-2.5">
                <BrandLogo className="size-10 rounded-xl border border-amber-400/40 shadow-lg" />
                <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                  {meta.badge}
                </span>
              </div>

              {activePortal === "wood-fire" && <WoodFireHandiVisual />}
              {activePortal === "kitchen" && <KitchenFloorplanVisual />}
              {activePortal === "scooter" && <ScooterStreakVisual />}

              <div className="space-y-1">
                <h1 className="font-heading text-3xl font-black tracking-tight text-white sm:text-4xl">
                  {meta.headline}
                </h1>
                <p className="text-xs font-medium tracking-wide text-amber-300/90 sm:text-sm">
                  {meta.sub}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PortalIntroContext.Provider>
  );
}
