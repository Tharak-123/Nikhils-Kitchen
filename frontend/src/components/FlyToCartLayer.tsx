import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

interface FlyClone {
  id: number;
  imageUrl: string;
  label: string;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
}

interface FlyToCartValue {
  triggerFly: (sourceEl: HTMLElement | null, imageUrl: string, label?: string) => void;
}

const FlyToCartContext = createContext<FlyToCartValue | null>(null);
let nextCloneId = 1;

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

export function FlyToCartProvider({ children }: { children: ReactNode }) {
  const [clones, setClones] = useState<FlyClone[]>([]);

  const triggerFly = useCallback((sourceEl: HTMLElement | null, imageUrl: string, label = "Dish") => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const targetRect = findCartTarget();
    if (!targetRect) return;

    const srcRect = sourceEl?.getBoundingClientRect();
    const startX = srcRect ? srcRect.left + srcRect.width / 2 - 22 : window.innerWidth / 2 - 22;
    const startY = srcRect ? srcRect.top + srcRect.height / 2 - 22 : window.innerHeight / 2 - 22;
    const endX = targetRect.left + targetRect.width / 2 - 22;
    const endY = targetRect.top + targetRect.height / 2 - 22;

    const midX = startX + (endX - startX) * 0.35;
    const midY = Math.min(startY, endY) - 44;

    const id = nextCloneId++;
    setClones((prev) => [...prev.slice(-8), { id, imageUrl, label, startX, startY, midX, midY, endX, endY }]);
  }, []);

  const removeClone = useCallback((id: number) => {
    setClones((prev) => prev.filter((c) => c.id !== id));
  }, []);

  return (
    <FlyToCartContext.Provider value={{ triggerFly }}>
      {children}
      <div className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-hidden="true">
        <AnimatePresence>
          {clones.map((c) => (
            <motion.div
              key={c.id}
              initial={{ x: c.startX, y: c.startY, scale: 0.9, opacity: 1 }}
              animate={{
                x: [c.startX, c.midX, c.endX],
                y: [c.startY, c.midY, c.endY],
                scale: [0.95, 1.08, 0.3],
                opacity: [1, 1, 0],
              }}
              transition={{
                duration: 0.62,
                times: [0, 0.35, 1],
                ease: [0.32, 0.72, 0, 1],
              }}
              onAnimationComplete={() => removeClone(c.id)}
              className="fixed left-0 top-0 size-11 overflow-hidden rounded-full border-2 border-primary bg-card shadow-2xl shadow-primary/40 will-change-transform"
            >
              {c.imageUrl ? (
                <img src={c.imageUrl} alt={c.label} className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center bg-primary text-xs font-bold text-primary-foreground">
                  +1
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </FlyToCartContext.Provider>
  );
}

export function useFlyToCart(): FlyToCartValue {
  const ctx = useContext(FlyToCartContext);
  if (!ctx) {
    return { triggerFly: () => {} };
  }
  return ctx;
}
