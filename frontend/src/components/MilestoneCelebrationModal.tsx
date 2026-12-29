import { AnimatePresence, motion } from "motion/react";
import { Award, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inr } from "@/lib/format";
import { hapticSuccess } from "@/lib/haptics";

const BURST_COLORS = ["#F59E0B", "#10B981", "#EF4444", "#38BDF8", "#FBBF24", "#A78BFA"];

interface MilestoneCelebrationModalProps {
  bonusAmount: number | null;
  milestoneOrders?: number;
  onClose: () => void;
}

/** Surprise iOS-style 100-Order Milestone Celebration Modal crediting Loyalty Milestone Bonus. */
export default function MilestoneCelebrationModal({
  bonusAmount,
  milestoneOrders = 100,
  onClose,
}: MilestoneCelebrationModalProps) {
  return (
    <AnimatePresence>
      {bonusAmount !== null && bonusAmount > 0 && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="milestone-celebration-modal"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Confetti Burst */}
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
            {Array.from({ length: 18 }).map((_, i) => {
              const ang = (i / 18) * Math.PI * 2;
              const dist = 110 + (i % 3) * 45;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{
                    x: Math.cos(ang) * dist,
                    y: Math.sin(ang) * dist,
                    scale: [0.4, 1.35, 0.7],
                    opacity: [1, 1, 0],
                    rotate: i * 40,
                  }}
                  transition={{ duration: 1.3, ease: "easeOut" }}
                  style={{ backgroundColor: BURST_COLORS[i % BURST_COLORS.length] }}
                  className="fixed size-3 rounded-sm"
                />
              );
            })}
          </div>

          <motion.div
            initial={{ scale: 0.8, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.85, y: 20, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="relative z-10 w-full max-w-sm overflow-hidden rounded-[28px] border border-amber-400/40 bg-card/95 p-6 text-center shadow-2xl backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close milestone celebration"
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-secondary text-foreground"
            >
              <X className="size-4" />
            </button>

            <motion.div
              animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              className="mx-auto mb-4 flex size-20 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500/25 to-emerald-500/25 text-amber-400 ring-2 ring-amber-400/50"
            >
              <Award className="size-10" />
            </motion.div>

            <p className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="size-3.5" />
              {milestoneOrders} Orders Completed!
            </p>

            <h2 className="mt-3 font-heading text-2xl font-black text-foreground">
              {inr(bonusAmount)} Milestone Bonus Unlocked!
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Congratulations on hitting {milestoneOrders} successful deliveries with Nikhil&apos;s Cloud Kitchen!
              We&apos;ve credited a <strong>Loyalty Milestone Bonus</strong> of{" "}
              <strong className="text-emerald-400">{inr(bonusAmount)}</strong> directly to your wallet.
            </p>

            <Button
              type="button"
              size="lg"
              onClick={() => {
                hapticSuccess();
                onClose();
              }}
              className="mt-5 w-full rounded-full font-semibold"
              data-testid="milestone-claim-btn"
            >
              Awesome! Claim to Wallet
            </Button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
