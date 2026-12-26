import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import HiluxSvgVehicle from "@/components/HiluxSvgVehicle";
import { playHiluxBlastSound, playHiluxCartAddSound } from "@/lib/soundEffects";

interface HiluxFlight {
  id: number;
  imageUrl: string;
  label: string;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  angleDeg: number;
}

interface HiluxBlast {
  id: number;
  imageUrl: string;
  label: string;
  x: number;
  y: number;
}

interface FlyToCartValue {
  triggerFly: (sourceEl: HTMLElement | null, imageUrl: string, label?: string) => void;
  triggerRemoveBlast: (sourceEl: HTMLElement | null, imageUrl: string, label?: string) => void;
}

const FlyToCartContext = createContext<FlyToCartValue | null>(null);
let nextEffectId = 1;

const CRUMB_VECTORS = [
  { dx: -44, dy: -38, rot: -120, color: "#EF4444" },
  { dx: 46, dy: -32, rot: 110, color: "#FB923C" },
  { dx: -52, dy: 14, rot: -95, color: "#FBBF24" },
  { dx: 52, dy: 18, rot: 135, color: "#EF4444" },
  { dx: -22, dy: -54, rot: 75, color: "#FDE047" },
  { dx: 26, dy: -52, rot: -80, color: "#F97316" },
  { dx: -28, dy: 42, rot: 145, color: "#FCA5A5" },
  { dx: 30, dy: 44, rot: -145, color: "#FBBF24" },
];

function findCartTarget(): DOMRect | null {
  if (typeof document === "undefined") return null;
  const candidates = [
    document.querySelector('[data-testid="floating-cart-pill"]'),
    document.querySelector('[data-testid="nav-cart-button"]'),
  ];
  for (const el of candidates) {
    if (el instanceof HTMLElement) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
  }
  return null;
}

/**
 * Dedicated fixed GPU-accelerated overlay (z-[9999], pointer-events-none) driving:
 * 1) Big Red Toyota Hilux carrying dishes from menu items -> Cart icon
 * 2) Cartoon mini-blast explosion when removing items from the Cart
 */
export function FlyToCartProvider({ children }: { children: ReactNode }) {
  const [flights, setFlights] = useState<HiluxFlight[]>([]);
  const [blasts, setBlasts] = useState<HiluxBlast[]>([]);

  const triggerFly = useCallback((sourceEl: HTMLElement | null, imageUrl: string, label = "Dish") => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const targetRect = findCartTarget();
    if (!targetRect) return;

    const srcRect = sourceEl?.getBoundingClientRect();
    const halfW = 26;
    const halfH = 48;
    const startX = (srcRect ? srcRect.left + srcRect.width / 2 : window.innerWidth / 2) - halfW;
    const startY = (srcRect ? srcRect.top + srcRect.height / 2 : window.innerHeight / 2) - halfH;
    const endX = targetRect.left + targetRect.width / 2 - halfW;
    const endY = targetRect.top + targetRect.height / 2 - halfH;

    // Slight gentle curve arc without going off-screen
    const midX = startX + (endX - startX) * 0.45;
    const midY = Math.max(12, Math.min(startY, endY) - 36);

    // Hilux SVG points downward (+Y = 90 deg), so rotate vector angle - 90 deg
    const angleDeg = Math.atan2(endY - startY, endX - startX) * (180 / Math.PI) - 90;

    playHiluxCartAddSound();
    const id = nextEffectId++;
    setFlights((prev) => [
      ...prev.slice(-7),
      { id, imageUrl, label, startX, startY, midX, midY, endX, endY, angleDeg },
    ]);
  }, []);

  const triggerRemoveBlast = useCallback((sourceEl: HTMLElement | null, imageUrl: string, label = "Dish") => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const srcRect = sourceEl?.getBoundingClientRect();
    const x = srcRect ? srcRect.left + srcRect.width / 2 : window.innerWidth / 2;
    const y = srcRect ? srcRect.top + srcRect.height / 2 : window.innerHeight / 2;

    playHiluxBlastSound();
    const id = nextEffectId++;
    setBlasts((prev) => [...prev.slice(-5), { id, imageUrl, label, x, y }]);
  }, []);

  const cleanupFlight = useCallback((id: number) => {
    setFlights((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const cleanupBlast = useCallback((id: number) => {
    setBlasts((prev) => prev.filter((b) => b.id !== id));
  }, []);

  return (
    <FlyToCartContext.Provider value={{ triggerFly, triggerRemoveBlast }}>
      {children}

      <div
        className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
        aria-hidden="true"
      >
        <AnimatePresence>
          {/* Add-to-Cart Hilux Delivery Flights */}
          {flights.map((f) => (
            <motion.div
              key={`hilux-fly-${f.id}`}
              data-testid={`hilux-fly-${f.id}`}
              initial={{
                x: f.startX,
                y: f.startY,
                scale: 0.72,
                opacity: 0.95,
                rotate: f.angleDeg,
              }}
              animate={{
                x: [f.startX, f.midX, f.endX, f.endX],
                y: [f.startY, f.midY, f.endY, f.endY],
                scale: [0.78, 1.0, 0.75, 0.42],
                opacity: [1, 1, 1, 0],
                rotate: [f.angleDeg, f.angleDeg, f.angleDeg, f.angleDeg],
              }}
              transition={{
                duration: 0.78,
                times: [0, 0.42, 0.84, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              onAnimationComplete={() => cleanupFlight(f.id)}
              className="fixed left-0 top-0 will-change-transform"
            >
              <HiluxSvgVehicle
                width={52}
                height={96}
                cruising={true}
                spinningWheels={true}
                cargoImageUrl={f.imageUrl}
              />
            </motion.div>
          ))}

          {/* Remove-from-Cart Hilux Mini-Blast Explosions */}
          {blasts.map((b) => (
            <div
              key={`hilux-blast-${b.id}`}
              data-testid={`hilux-blast-${b.id}`}
              style={{
                transform: `translate3d(${b.x}px, ${b.y}px, 0)`,
              }}
              className="fixed left-0 top-0 will-change-transform"
            >
              {/* Phase 1 (0-130ms): Rumble/shake Hilux then burst out */}
              <motion.div
                initial={{ x: -24, y: -44, scale: 0.85, opacity: 1, rotate: 0 }}
                animate={{
                  x: [-24, -27, -21, -24],
                  y: [-44, -46, -42, -44],
                  scale: [0.85, 0.96, 1.15, 0.2],
                  opacity: [1, 1, 0.85, 0],
                  rotate: [0, -7, 7, 14],
                }}
                transition={{ duration: 0.3, times: [0, 0.25, 0.5, 1] }}
                className="relative"
              >
                <HiluxSvgVehicle
                  width={48}
                  height={88}
                  showBeams={false}
                  cargoImageUrl={b.imageUrl}
                />
              </motion.div>

              {/* Phase 2: Expanding fiery crimson/orange shockwave ring */}
              <motion.div
                initial={{ x: -32, y: -32, scale: 0.2, opacity: 0 }}
                animate={{ scale: [0.2, 1.45, 2.3], opacity: [0, 0.95, 0] }}
                transition={{ duration: 0.52, delay: 0.1, ease: "easeOut" }}
                onAnimationComplete={() => cleanupBlast(b.id)}
                className="fixed left-0 top-0 size-16 rounded-full border-4 border-orange-400 bg-gradient-to-tr from-red-600/60 via-orange-500/40 to-amber-300/60 shadow-[0_0_28px_rgba(239,68,68,0.8)]"
              />

              {/* Flash starburst */}
              <motion.div
                initial={{ x: -20, y: -20, scale: 0.1, opacity: 0, rotate: 0 }}
                animate={{ scale: [0.1, 1.6, 0.6], opacity: [0, 1, 0], rotate: [0, 45, 90] }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="fixed left-0 top-0 flex size-10 items-center justify-center text-2xl"
              >
                💥
              </motion.div>

              {/* Flying sparks, smoke puffs & food-crumb particles */}
              {CRUMB_VECTORS.map((p, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: -4, y: -4, scale: 0, opacity: 0, rotate: 0 }}
                  animate={{
                    x: [-4, p.dx * 0.7, p.dx],
                    y: [-4, p.dy * 0.7, p.dy + 12],
                    scale: [0, 1.25, 0.2],
                    opacity: [0, 1, 0],
                    rotate: [0, p.rot],
                  }}
                  transition={{ duration: 0.5, delay: 0.11, ease: "easeOut" }}
                  style={{ backgroundColor: p.color }}
                  className="fixed left-0 top-0 size-2.5 rounded-sm shadow-sm"
                />
              ))}
            </div>
          ))}
        </AnimatePresence>
      </div>
    </FlyToCartContext.Provider>
  );
}

export function useFlyToCart(): FlyToCartValue {
  const ctx = useContext(FlyToCartContext);
  if (!ctx) {
    return { triggerFly: () => {}, triggerRemoveBlast: () => {} };
  }
  return ctx;
}
