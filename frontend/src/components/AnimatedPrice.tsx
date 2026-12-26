import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AnimatedPriceProps {
  value: number;
  className?: string;
  shine?: boolean;
  pulse?: boolean;
  popOnChange?: boolean;
}

/** 60fps animated price counter with optional shimmer sweep and pop-bounce transition. */
export default function AnimatedPrice({
  value,
  className,
  shine = false,
  pulse = false,
  popOnChange = true,
}: AnimatedPriceProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;
    if (from === to) return;

    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(to);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const duration = 340;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        frame = requestAnimationFrame(step);
      } else {
        setDisplay(to);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const rounded = Number.isInteger(value) ? Math.round(display) : Math.round(display * 100) / 100;

  return (
    <motion.span
      key={popOnChange ? `p-${value}` : "static"}
      initial={popOnChange ? { scale: 0.94 } : false}
      animate={popOnChange ? { scale: 1 } : undefined}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={cn(
        "tabular-nums inline-block font-mono font-bold",
        shine && "price-shine-text",
        pulse && "animate-pulse",
        className,
      )}
    >
      {inr(rounded)}
    </motion.span>
  );
}
