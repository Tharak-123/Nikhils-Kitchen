import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BRAND_LOGO_PRIMARY } from "@/lib/brand";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { playHiluxDriveSound } from "@/lib/soundEffects";

type DriveDirection = "down" | "up";

interface HiluxContextValue {
  isDriving: boolean;
  triggerDrive: (direction: DriveDirection) => void;
}

const HiluxContext = createContext<HiluxContextValue | null>(null);

export function useHiluxScroll(): HiluxContextValue {
  const ctx = useContext(HiluxContext);
  if (!ctx) {
    return {
      isDriving: false,
      triggerDrive: () => {},
    };
  }
  return ctx;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Hardware-accelerated fixed overlay layer + scroll controller that drives a
 * crimson Toyota Hilux Mobile Cloud Kitchen seamlessly between Top Header and Bottom Footer.
 */
export function HiluxScrollProvider({ children }: { children: ReactNode }) {
  const [driveState, setDriveState] = useState<{
    active: boolean;
    direction: DriveDirection;
    progress: number;
  }>({ active: false, direction: "down", progress: 0 });

  const isDrivingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerDrive = useCallback((direction: DriveDirection) => {
    if (typeof window === "undefined") return;
    if (isDrivingRef.current) return; // Prevent rapid double-triggers mid-trip

    const doc = document.documentElement;
    const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    const startY = window.scrollY;
    const targetY = direction === "down" ? maxScroll : 0;

    // Respect prefers-reduced-motion: smooth scroll without animated vehicle
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      hapticTap(10);
      window.scrollTo({ top: targetY, behavior: "smooth" });
      return;
    }

    isDrivingRef.current = true;
    hapticTap(14);
    const durationMs = 4200; // Relaxed 4.2s cruise so customers experience the ride & engine sound
    playHiluxDriveSound(direction, durationMs / 1000);

    const startTime = performance.now();
    setDriveState({ active: true, direction, progress: 0 });

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const raw = Math.min(1, elapsed / durationMs);
      const eased = easeInOutCubic(raw);

      if (Math.abs(targetY - startY) > 2) {
        window.scrollTo({ top: startY + (targetY - startY) * eased, behavior: "auto" });
      }
      setDriveState({ active: true, direction, progress: eased });

      if (raw < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        hapticSuccess();
        isDrivingRef.current = false;
        setDriveState((prev) => ({ ...prev, active: false, progress: 1 }));
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  // Compute GPU transform for current viewport position
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const startTop = 58;
  const endTop = Math.max(startTop + 120, vh - 216);
  const travelY =
    driveState.direction === "down"
      ? startTop + (endTop - startTop) * driveState.progress
      : endTop - (endTop - startTop) * driveState.progress;

  // Smooth engine vibration + realistic highway suspension float synchronized to progress
  const cruising = driveState.progress > 0.08 && driveState.progress < 0.9;
  const wobbleX = Math.sin(driveState.progress * Math.PI * 30) * (cruising ? 2.2 : 0.8);
  const suspensionScale = 1 + Math.sin(driveState.progress * Math.PI * 22) * 0.018;
  const opacity =
    driveState.progress < 0.06
      ? driveState.progress / 0.06
      : driveState.progress > 0.9
        ? Math.max(0, (1 - driveState.progress) / 0.1)
        : 1;

  const isUp = driveState.direction === "up";

  return (
    <HiluxContext.Provider value={{ isDriving: driveState.active, triggerDrive }}>
      {children}

      {driveState.active && (
        <div
          aria-hidden="true"
          data-testid={`hilux-drive-overlay-${driveState.direction}`}
          className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
        >
          <div
            style={{
              transform: `translate3d(${wobbleX}px, ${travelY}px, 0) scale(${suspensionScale})`,
              opacity,
            }}
            className="fixed right-3 top-0 will-change-transform sm:right-8"
          >
            {/* Direction flip: 0deg points downward (front cab down), 180deg drives cleanly upward */}
            <div
              style={{
                transform: isUp ? "rotate(180deg)" : "rotate(0deg)",
              }}
              className="relative flex flex-col items-center"
            >
              {/* Subtle highway wind lines when cruising at full pace */}
              {cruising && (
                <div className="pointer-events-none absolute -inset-x-4 inset-y-4 flex justify-between opacity-45">
                  <span className="h-14 w-0.5 animate-pulse rounded-full bg-gradient-to-b from-transparent via-amber-300 to-transparent" />
                  <span className="mt-10 h-16 w-0.5 animate-pulse rounded-full bg-gradient-to-b from-transparent via-white to-transparent" />
                </div>
              )}

              {/* Trailing kitchen steam & exhaust puffs behind cargo bed */}
              <div className="pointer-events-none -mb-3 flex gap-2 opacity-95">
                <span className="size-3.5 animate-ping rounded-full bg-white/70 blur-[2px]" />
                <span className="size-5 animate-pulse rounded-full bg-orange-300/65 blur-[3px]" />
                <span className="size-3 animate-ping rounded-full bg-zinc-200/60 blur-[2px]" />
              </div>

              {/* Crimson Toyota Hilux Double-Cab Mobile Cloud Kitchen SVG (facing downward) */}
              <svg
                width="110"
                height="208"
                viewBox="0 0 110 210"
                className="drop-shadow-[0_16px_28px_rgba(0,0,0,0.72)]"
              >
                <defs>
                  <linearGradient id="hiluxBodyGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#EF4444" />
                    <stop offset="50%" stopColor="#B91C1C" />
                    <stop offset="100%" stopColor="#7F1D1D" />
                  </linearGradient>
                  <linearGradient id="hiluxBeamGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="taillightGlow" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="#FF2E2E" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#FF2E2E" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id="bedLogoClip">
                    <rect x="27" y="25" width="56" height="56" rx="10" />
                  </clipPath>
                </defs>

                {/* Headlight beams shining ahead (downward in local SVG orientation) */}
                <polygon points="22,182 36,182 44,210 6,210" fill="url(#hiluxBeamGrad)" />
                <polygon points="74,182 88,182 104,210 66,210" fill="url(#hiluxBeamGrad)" />

                {/* Rear taillight glow flares when ascending upward */}
                {isUp && (
                  <>
                    <polygon points="20,16 32,16 28,0 14,0" fill="url(#taillightGlow)" />
                    <polygon points="78,16 90,16 96,0 82,0" fill="url(#taillightGlow)" />
                  </>
                )}

                {/* Four rugged off-road wheels */}
                <rect x="8" y="34" width="11" height="28" rx="4" fill="#18181B" />
                <rect x="91" y="34" width="11" height="28" rx="4" fill="#18181B" />
                <rect x="8" y="132" width="11" height="28" rx="4" fill="#18181B" />
                <rect x="91" y="132" width="11" height="28" rx="4" fill="#18181B" />

                {/* Black side steps & wing mirrors */}
                <rect x="13" y="88" width="6" height="44" rx="2" fill="#27272A" />
                <rect x="91" y="88" width="6" height="44" rx="2" fill="#27272A" />
                <ellipse cx="14" cy="134" rx="5" ry="3.5" fill="#991B1B" stroke="#18181B" strokeWidth="1.5" />
                <ellipse cx="96" cy="134" rx="5" ry="3.5" fill="#991B1B" stroke="#18181B" strokeWidth="1.5" />

                {/* Main Hilux pickup chassis */}
                <rect
                  x="17"
                  y="14"
                  width="76"
                  height="168"
                  rx="16"
                  fill="url(#hiluxBodyGrad)"
                  stroke="#450A0A"
                  strokeWidth="2.5"
                />

                {/* Rear Mobile Kitchen Cargo Bed Canopy (upper portion in local coords = rear of truck) */}
                <rect
                  x="21"
                  y="18"
                  width="68"
                  height="74"
                  rx="10"
                  fill="#18181B"
                  stroke="#F59E0B"
                  strokeWidth="1.8"
                />
                {/* Stainless steel canopy rails */}
                <line x1="25" y1="22" x2="25" y2="88" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
                <line x1="85" y1="22" x2="85" y2="88" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />

                {/* Glowing Kitchen Bed Banner + Nikhil's Cloud Kitchen Logo */}
                <rect x="27" y="25" width="56" height="56" rx="10" fill="#9B1C1F" />
                <image
                  href={BRAND_LOGO_PRIMARY}
                  x="27"
                  y="25"
                  width="56"
                  height="56"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath="url(#bedLogoClip)"
                />
                {/* Roof kitchen exhaust fan / steam vent */}
                <circle cx="55" cy="85" r="4" fill="#F59E0B" stroke="#27272A" strokeWidth="1.5" />

                {/* Hilux Double-Cab Roof & Glass */}
                <rect x="23" y="96" width="64" height="44" rx="10" fill="#991B1B" stroke="#FCA5A5" strokeWidth="0.9" />
                {/* Roof rack bars */}
                <line x1="29" y1="102" x2="81" y2="102" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="29" y1="118" x2="81" y2="118" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
                {/* Rear cab window & front windshield */}
                <rect x="28" y="96" width="54" height="7" rx="3" fill="#09090B" />
                <path d="M 25 128 Q 55 122 85 128 L 81 143 Q 55 139 29 143 Z" fill="#18181B" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1" />

                {/* Muscular Hilux Hood & Intake */}
                <path d="M 23 144 Q 55 140 87 144 L 88 175 Q 55 182 22 175 Z" fill="#DC2626" />
                <rect x="42" y="150" width="26" height="10" rx="3" fill="#18181B" />

                {/* Rugged Front Bull-Bar Grille */}
                <rect x="30" y="176" width="50" height="7" rx="3.5" fill="#18181B" stroke="#D4D4D8" strokeWidth="1" />

                {/* Glowing Front Headlights */}
                <rect x="22" y="173" width="12" height="6" rx="2.5" fill="#FEF08A" />
                <rect x="76" y="173" width="12" height="6" rx="2.5" fill="#FEF08A" />

                {/* Rear Tail-lights */}
                <rect x="20" y="15" width="11" height="5" rx="2" fill={isUp ? "#FF3B30" : "#B91C1C"} />
                <rect x="79" y="15" width="11" height="5" rx="2" fill={isUp ? "#FF3B30" : "#B91C1C"} />
              </svg>
            </div>
          </div>
        </div>
      )}
    </HiluxContext.Provider>
  );
}
