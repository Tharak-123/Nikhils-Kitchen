import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import { hapticHeavy, hapticSuccess } from "@/lib/haptics";
import { cn } from "@/lib/utils";

interface SlideToOrderProps {
  label: string;
  disabled?: boolean;
  isPending?: boolean;
  onSlideComplete: () => void;
}

/** iOS-style swipeable "Slide to Order" bar to prevent accidental checkout taps. */
export default function SlideToOrder({
  label,
  disabled = false,
  isPending = false,
  onSlideComplete,
}: SlideToOrderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [maxTravel, setMaxTravel] = useState(220);
  const [completed, setCompleted] = useState(false);
  const x = useMotionValue(0);

  const labelOpacity = useTransform(x, [0, maxTravel * 0.6], [1, 0]);
  const fillWidth = useTransform(x, [0, maxTravel], ["0%", "100%"]);

  useEffect(() => {
    const measure = () => {
      if (!trackRef.current) return;
      // 52px knob + 8px padding
      setMaxTravel(Math.max(120, trackRef.current.clientWidth - 60));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!isPending && completed) {
      const id = setTimeout(() => {
        setCompleted(false);
        x.set(0);
      }, 900);
      return () => clearTimeout(id);
    }
  }, [isPending, completed, x]);

  const handleDragEnd = () => {
    if (disabled || isPending) {
      x.set(0);
      return;
    }
    if (x.get() >= maxTravel * 0.78) {
      hapticSuccess();
      setCompleted(true);
      x.set(maxTravel);
      onSlideComplete();
    } else {
      x.set(0);
    }
  };

  return (
    <div className="space-y-2">
      <div
        ref={trackRef}
        className={cn(
          "relative flex h-14 w-full select-none items-center overflow-hidden rounded-full border border-primary/30 bg-secondary/80 p-1 shadow-inner",
          disabled && "opacity-50",
        )}
        data-testid="slide-to-order-track"
      >
        <motion.div
          style={{ width: fillWidth }}
          className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-primary/25"
        />

        <motion.span
          style={{ opacity: labelOpacity }}
          className="tabular-nums pointer-events-none absolute inset-0 flex items-center justify-center pl-8 text-sm font-semibold text-foreground"
        >
          {isPending ? "Placing order…" : label}
        </motion.span>

        <motion.div
          drag={disabled || isPending || completed ? false : "x"}
          dragConstraints={{ left: 0, right: maxTravel }}
          dragElastic={0.05}
          dragMomentum={false}
          onDragStart={() => hapticHeavy()}
          onDragEnd={handleDragEnd}
          style={{ x }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className={cn(
            "relative z-10 flex size-12 cursor-grab items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 active:cursor-grabbing will-change-transform",
            completed && "bg-emerald-500 text-white",
          )}
          data-testid="slide-to-order-knob"
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completed ? 100 : 0}
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if (!disabled && !isPending && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              hapticSuccess();
              onSlideComplete();
            }
          }}
        >
          {isPending ? (
            <Loader2 className="size-5 animate-spin" />
          ) : completed ? (
            <Check className="size-5" />
          ) : (
            <ChevronRight className="size-5" />
          )}
        </motion.div>
      </div>

      {/* Accessible tap fallback */}
      <button
        type="button"
        disabled={disabled || isPending}
        onClick={() => {
          hapticSuccess();
          onSlideComplete();
        }}
        data-testid="checkout-submit-button"
        className="w-full text-center text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:pointer-events-none"
      >
        Prefer a single tap? Tap here to {label.toLowerCase()}
      </button>
    </div>
  );
}
