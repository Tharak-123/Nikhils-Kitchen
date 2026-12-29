import { AnimatePresence, motion } from "motion/react";
import { BellRing, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hapticTap } from "@/lib/haptics";
import { useAudioUnlocked, useSoundMuted } from "@/lib/soundEffects";

/** Persistent iOS-glass banner prompting mobile/desktop visitors to unlock live audio alerts on first visit. */
export default function SoundUnlockBanner() {
  const [unlocked, unlock] = useAudioUnlocked();
  const [muted] = useSoundMuted();

  const visible = !unlocked && !muted;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="border-b border-primary/25 bg-primary/10 backdrop-blur-md"
          data-testid="sound-unlock-banner"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
            <p className="flex items-center gap-2 text-xs font-medium text-foreground">
              <BellRing className="size-3.5 animate-pulse text-primary" />
              <span>
                Enable Live Sound Alerts to hear real-time kitchen chimes, Hilux delivery audio &amp; doorbell notifications.
              </span>
            </p>
            <Button
              type="button"
              size="xs"
              onClick={() => {
                hapticTap(10);
                unlock();
              }}
              data-testid="enable-live-sound-btn"
              className="gap-1.5 rounded-full font-semibold shadow-sm"
            >
              <Volume2 className="size-3.5" />
              Enable Live Sound Alerts
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
