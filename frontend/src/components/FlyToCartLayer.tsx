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
  { dx: -72, dy: -62, rot: -150, color: "#EF4444", size: "size-3.5" },
  { dx: 74, dy: -54, rot: 140, color: "#FB923C", size: "size-3" },
  { dx: -82, dy: 20, rot: -115, color: "#FBBF24", size: "size-3.5" },
  { dx: 82, dy: 24, rot: 165, color: "#EF4444", size: "size-3" },
  { dx: -38, dy: -84, rot: 95, color: "#FDE047", size: "size-2.5" },
  { dx: 42, dy: -82, rot: -90, color: "#F97316", size: "size-3.5" },
  { dx: -44, dy: 68, rot: 170, color: "#FCA5A5", size: "size-3" },
  { dx: 48, dy: 70, rot: -165, color: "#FBBF24", size: "size-3.5" },
  { dx: -64, dy: -16, rot: 60, color: "#FFFFFF", size: "size-4 rounded-full opacity-80" },
  { dx: 64, dy: -18, rot: -70, color: "#E4E4E7", size: "size-4 rounded-full opacity-80" },
  { dx: 0, dy: -92, rot: 180, color: "#DC2626", size: "size-3" },
  { dx: 4, dy: 76, rot: -120, color: "#F59E0B", size: "size-3" },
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
 * 1) Big Red Toyota Hilux carrying the exact product cleanly to the Cart (~2.1s scenic ride)
 * 2) Dramatic cartoon mini-blast explosion (~1.45s) when deleting an item from Cart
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
    const halfW = 38;
    const halfH = 70;
    const startX = (srcRect ? srcRect.left + srcRect.width / 2 : window.innerWidth / 2) - halfW;
    const startY = (srcRect ? srcRect.top + srcRect.height / 2 : window.innerHeight / 2) - halfH;
    const endX = targetRect.left + targetRect.width / 2 - halfW;
    const endY = targetRect.top + targetRect.height / 2 - halfH;

    // Wide graceful road curve so customer sees the Hilux & dish travel across the screen
    const dx = endX - startX;
    const midX = startX + dx * 0.48 + (Math.abs(dx) < 80 ? -55 : 0);
    const midY = Math.max(18, Math.min(startY, endY) - 64);

    // Hilux SVG points downward (+Y = 90 deg)
    const angleDeg = Math.atan2(endY - startY, endX - startX) * (180 / Math.PI) - 90;

    playHiluxCartAddSound(2.1);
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
          {/* Add-to-Cart Hilux Delivery Flights (~2.1s clearly showcasing dish in cargo bed) */}
          {flights.map((f) => (
            <motion.div
              key={`hilux-fly-${f.id}`}
              data-testid={`hilux-fly-${f.id}`}
              initial={{
                x: f.startX,
                y: f.startY,
                scale: 0.78,
                opacity: 0,
                rotate: f.angleDeg,
              }}
              animate={{
                x: [f.startX, f.startX, f.midX, f.endX, f.endX],
                y: [f.startY, f.startY, f.midY, f.endY, f.endY],
                scale: [0.8, 1.12, 1.08, 0.9, 0.4],
                opacity: [0, 1, 1, 1, 0],
                rotate: [f.angleDeg, f.angleDeg, f.angleDeg, f.angleDeg, f.angleDeg],
              }}
              transition={{
                duration: 2.1,
                times: [0, 0.14, 0.54, 0.86, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              onAnimationComplete={() => cleanupFlight(f.id)}
              className="fixed left-0 top-0 will-change-transform"
            >
              <HiluxSvgVehicle
                width={76}
                height={140}
                cruising={true}
                spinningWheels={true}
                cargoImageUrl={f.imageUrl}
              />
            </motion.div>
          ))}

          {/* Remove-from-Cart Hilux Mini-Blast Explosions (~1.45s dramatic rumble + multi-ring comic blast) */}
          {blasts.map((b) => (
            <div
              key={`hilux-blast-${b.id}`}
              data-testid={`hilux-blast-${b.id}`}
              style={{
                transform: `translate3d(${b.x}px, ${b.y}px, 0)`,
              }}
              className="fixed left-0 top-0 will-change-transform"
            >
              {/* Phase 1 (0 -> 0.42s): Larger Hilux holding the dish shakes & revs before blasting */}
              <motion.div
                initial={{ x: -36, y: -66, scale: 0.92, opacity: 1, rotate: 0 }}
                animate={{
                  x: [-36, -42, -30, -44, -28, -36],
                  y: [-66, -69, -63, -70, -62, -66],
                  scale: [0.92, 1.06, 1.04, 1.14, 1.24, 0.15],
                  opacity: [1, 1, 1, 1, 0.9, 0],
                  rotate: [0, -8, 8, -11, 11, 20],
                }}
                transition={{ duration: 0.56, times: [0, 0.18, 0.36, 0.55, 0.74, 1] }}
                className="relative"
              >
                <HiluxSvgVehicle
                  width={72}
                  height={132}
                  showBeams={false}
                  cargoImageUrl={b.imageUrl}
                />
              </motion.div>

              {/* Phase 2A: Primary crimson/orange shockwave ring */}
              <motion.div
                initial={{ x: -48, y: -48, scale: 0.2, opacity: 0 }}
                animate={{ scale: [0.2, 1.85, 2.9], opacity: [0, 0.98, 0] }}
                transition={{ duration: 0.98, delay: 0.38, ease: "easeOut" }}
                onAnimationComplete={() => cleanupBlast(b.id)}
                className="fixed left-0 top-0 size-24 rounded-full border-4 border-orange-400 bg-gradient-to-tr from-red-600/75 via-orange-500/55 to-amber-300/75 shadow-[0_0_40px_rgba(239,68,68,0.9)]"
              />

              {/* Phase 2B: Secondary outer smoke ring */}
              <motion.div
                initial={{ x: -40, y: -40, scale: 0.2, opacity: 0 }}
                animate={{ scale: [0.2, 1.5, 2.5], opacity: [0, 0.75, 0] }}
                transition={{ duration: 0.85, delay: 0.48, ease: "easeOut" }}
                className="fixed left-0 top-0 size-20 rounded-full border-2 border-amber-200/80 bg-zinc-400/25"
              />

              {/* Bright comic starburst center */}
              <motion.div
                initial={{ x: -28, y: -28, scale: 0.1, opacity: 0, rotate: -15 }}
                animate={{ scale: [0.1, 2.35, 1.15], opacity: [0, 1, 0], rotate: [-15, 30, 85] }}
                transition={{ duration: 0.78, delay: 0.38 }}
                className="fixed left-0 top-0 flex size-14 items-center justify-center text-4xl"
              >
                💥
              </motion.div>

              {/* Flying sparks, smoke puffs & food-crumb particles */}
              {CRUMB_VECTORS.map((p, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: -6, y: -6, scale: 0, opacity: 0, rotate: 0 }}
                  animate={{
                    x: [-6, p.dx * 0.65, p.dx],
                    y: [-6, p.dy * 0.65, p.dy + 18],
                    scale: [0, 1.4, 0.2],
                    opacity: [0, 1, 0],
                    rotate: [0, p.rot],
                  }}
                  transition={{ duration: 0.92, delay: 0.4, ease: "easeOut" }}
                  style={{ backgroundColor: p.color }}
                  className={`fixed left-0 top-0 rounded-sm shadow-sm ${p.size}`}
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
