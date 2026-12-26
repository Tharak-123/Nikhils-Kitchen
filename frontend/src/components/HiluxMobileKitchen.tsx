import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import HiluxSvgVehicle from "@/components/HiluxSvgVehicle";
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
    if (isDrivingRef.current) return;

    const doc = document.documentElement;
    const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    const startY = window.scrollY;
    const targetY = direction === "down" ? maxScroll : 0;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      hapticTap(10);
      window.scrollTo({ top: targetY, behavior: "smooth" });
      return;
    }

    isDrivingRef.current = true;
    hapticTap(14);
    const durationMs = 4200;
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

  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const startTop = 58;
  const endTop = Math.max(startTop + 120, vh - 216);
  const travelY =
    driveState.direction === "down"
      ? startTop + (endTop - startTop) * driveState.progress
      : endTop - (endTop - startTop) * driveState.progress;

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
            <div
              style={{
                transform: isUp ? "rotate(180deg)" : "rotate(0deg)",
              }}
            >
              <HiluxSvgVehicle
                width={110}
                height={208}
                isUp={isUp}
                cruising={cruising}
                spinningWheels={cruising}
              />
            </div>
          </div>
        </div>
      )}
    </HiluxContext.Provider>
  );
}
