import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Instagram, Linkedin, Mail, Phone, Sparkles, X } from "lucide-react";
import { DEVELOPER_CONFIG } from "@/data/developerConfig";
import { hapticTap } from "@/lib/haptics";

interface DeveloperSheetProps {
  open: boolean;
  onClose: () => void;
}

export default function DeveloperSheet({ open, onClose }: DeveloperSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={`About ${DEVELOPER_CONFIG.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: "100%", opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.5 }}
            transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-t-[28px] border border-white/15 bg-[#12141A]/90 p-6 text-white shadow-2xl backdrop-blur-[20px] sm:rounded-[28px]"
            data-testid="developer-bottom-sheet"
          >
            {/* Subtle crimson & gold ambient halo */}
            <div className="pointer-events-none -top-20 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#DC2626]/25 via-[#F59E0B]/20 to-[#DC2626]/25 blur-[64px] absolute" />

            {/* Drag handle */}
            <div className="mb-3 flex items-center justify-center">
              <span className="h-1 w-10 rounded-full bg-white/25" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close developer sheet"
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/10 text-zinc-200 transition-colors hover:bg-white/20"
            >
              <X className="size-4" />
            </button>

            <div className="relative space-y-5">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                  <Sparkles className="size-3" />
                  Designed &amp; Developed By
                </span>
                <h2 className="font-heading text-2xl font-bold tracking-tight text-white">
                  {DEVELOPER_CONFIG.name}
                </h2>
                <p className="text-sm font-medium text-[#FB923C]">
                  {DEVELOPER_CONFIG.role}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    ({DEVELOPER_CONFIG.stack})
                  </span>
                </p>
              </div>

              <p className="text-sm leading-relaxed text-zinc-300">
                {DEVELOPER_CONFIG.tagline}
              </p>

              <p className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-zinc-300">
                {DEVELOPER_CONFIG.ctaPrompt}
              </p>

              {/* Social action buttons */}
              <div className="grid grid-cols-3 gap-2.5">
                <a
                  href={DEVELOPER_CONFIG.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTap(10)}
                  data-testid="developer-link-linkedin"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 py-3 text-xs font-medium text-zinc-200 transition-colors hover:border-[#0A66C2]/60 hover:bg-[#0A66C2]/15 hover:text-white"
                >
                  <Linkedin className="size-4 text-[#60A5FA]" />
                  LinkedIn
                </a>
                <a
                  href={DEVELOPER_CONFIG.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTap(10)}
                  data-testid="developer-link-instagram"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 py-3 text-xs font-medium text-zinc-200 transition-colors hover:border-pink-500/60 hover:bg-pink-500/15 hover:text-white"
                >
                  <Instagram className="size-4 text-pink-400" />
                  Instagram
                </a>
                <a
                  href={`mailto:${DEVELOPER_CONFIG.email}`}
                  onClick={() => hapticTap(10)}
                  data-testid="developer-link-email"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 py-3 text-xs font-medium text-zinc-200 transition-colors hover:border-amber-400/60 hover:bg-amber-400/15 hover:text-white"
                >
                  <Mail className="size-4 text-amber-300" />
                  Email
                </a>
              </div>

              {/* Call Developer & Book a Custom App CTA */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <a
                  href={DEVELOPER_CONFIG.phoneTel}
                  onClick={() => hapticTap(10)}
                  data-testid="developer-call-cta"
                  className="flex items-center justify-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                >
                  <Phone className="size-3.5" />
                  Call Developer · {DEVELOPER_CONFIG.phoneDisplay}
                </a>
                <a
                  href={DEVELOPER_CONFIG.inquiryMailto}
                  onClick={() => hapticTap(12)}
                  data-testid="developer-book-cta"
                  className="flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#DC2626] to-[#EA580C] px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-red-900/30 transition-transform active:scale-[0.98] hover:brightness-110"
                >
                  Book a Custom App
                  <ArrowUpRight className="size-4" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
