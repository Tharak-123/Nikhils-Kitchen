import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { toast } from "sonner";
import {
  Activity,
  BadgeCheck,
  ChefHat,
  Coffee,
  Cpu,
  Flame,
  Heart,
  Instagram,
  Layers,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { DEVELOPER_CONFIG } from "@/data/developerConfig";
import { DeveloperModalContext } from "@/lib/developerModalContext";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { playDeliveredSound } from "@/lib/soundEffects";

interface DeveloperSheetProps {
  open: boolean;
  onClose: () => void;
}

const METRIC_ICONS = {
  sync: Activity,
  audio: Volume2,
  pricing: MapPin,
  ledger: ShieldCheck,
  spatial: Layers,
  motion: Flame,
} as const;

const COFFEE_PARTICLES = [
  { x: -110, y: -88, rot: -25, color: "#F59E0B", kind: "heart" },
  { x: -72, y: -120, rot: 18, color: "#EF4444", kind: "heart" },
  { x: -24, y: -138, rot: -12, color: "#38BDF8", kind: "dot" },
  { x: 26, y: -135, rot: 22, color: "#FBBF24", kind: "dot" },
  { x: 74, y: -116, rot: -18, color: "#EF4444", kind: "heart" },
  { x: 112, y: -84, rot: 28, color: "#10B981", kind: "dot" },
  { x: -94, y: -42, rot: -32, color: "#FB923C", kind: "dot" },
  { x: 96, y: -44, rot: 30, color: "#F43F5E", kind: "heart" },
  { x: -46, y: -96, rot: 14, color: "#FDE68A", kind: "dot" },
  { x: 48, y: -98, rot: -16, color: "#EC4899", kind: "heart" },
] as const;

export function DeveloperModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  const openDeveloperModal = useCallback(() => setOpen(true), []);
  const closeDeveloperModal = useCallback(() => setOpen(false), []);

  const value = useMemo(
    () => ({ open, openDeveloperModal, closeDeveloperModal }),
    [open, openDeveloperModal, closeDeveloperModal],
  );

  return (
    <DeveloperModalContext.Provider value={value}>
      {children}
      <DeveloperSheet open={open} onClose={closeDeveloperModal} />
    </DeveloperModalContext.Provider>
  );
}

export default function DeveloperSheet({ open, onClose }: DeveloperSheetProps) {
  const [coffeeBurstId, setCoffeeBurstId] = useState(0);
  const portraitRef = useRef<HTMLDivElement | null>(null);

  // 3D tilt/parallax motion values
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 220, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 220, damping: 24 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const chipParallaxX = useTransform(smoothX, [-0.5, 0.5], [-12, 12]);
  const chipParallaxY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);

  const handleHeroMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = portraitRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const resetHeroTilt = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleSendCoffee = () => {
    hapticSuccess();
    playDeliveredSound();
    setCoffeeBurstId((n) => n + 1);
    toast.success("Thanks for supporting the developer!");
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[150] flex items-end justify-center p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`About ${DEVELOPER_CONFIG.fullName}`}
          data-testid="developer-modal-backdrop"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Main Spatial iOS Modal */}
          <motion.div
            initial={{ y: 48, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 48, scale: 0.96, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.85 }}
            className="relative z-10 max-h-[92svh] w-full max-w-2xl overflow-y-auto rounded-t-[30px] border border-white/15 bg-[#0C0E14]/92 p-5 text-white shadow-[0_32px_90px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:rounded-[32px] sm:p-7"
            data-testid="developer-bottom-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient radial glows */}
            <div className="pointer-events-none absolute -top-28 left-1/2 h-56 w-[440px] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-500/20 via-red-600/15 to-cyan-500/20 blur-[72px]" />

            {/* Mobile sheet handle */}
            <div className="mb-3 flex items-center justify-center sm:hidden">
              <span className="h-1 w-11 rounded-full bg-white/25" />
            </div>

            {/* Top utility row: Live Status Pill + Close Button */}
            <div className="relative z-10 mb-5 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-300 backdrop-blur-md">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                </span>
                Status: Active &amp; Live
              </span>

              <button
                type="button"
                onClick={() => {
                  hapticTap(8);
                  onClose();
                }}
                aria-label="Close developer showcase"
                data-testid="developer-modal-close"
                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-zinc-200 transition-colors hover:bg-white/20 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Section 1: Hero Visual + Parallax Frame + Header */}
            <div
              ref={portraitRef}
              onMouseMove={handleHeroMouseMove}
              onMouseLeave={resetHeroTilt}
              className="relative flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center backdrop-blur-md sm:px-6"
              style={{ perspective: 900 }}
            >
              {/* Floating translucent code-snippet cards */}
              <motion.div
                style={{ x: chipParallaxX, y: chipParallaxY }}
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute left-3 top-4 hidden rounded-xl border border-cyan-400/25 bg-[#0F172A]/80 px-2.5 py-1.5 text-left font-mono text-[10px] text-cyan-200 shadow-lg backdrop-blur-md sm:block"
              >
                <span className="text-amber-300">const</span> CloudKitchenEngine = () =&gt; &#123;
                <span className="block text-emerald-300/90">  sync(&quot;60fps-ios&quot;);</span>
                &#125;
              </motion.div>

              <motion.div
                style={{ x: chipParallaxX, y: chipParallaxY }}
                animate={{ y: [0, 7, 0] }}
                transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                className="pointer-events-none absolute bottom-4 right-3 hidden rounded-xl border border-amber-400/25 bg-[#1B130B]/80 px-2.5 py-1.5 text-left font-mono text-[10px] text-amber-200 shadow-lg backdrop-blur-md sm:block"
              >
                <span className="text-sky-300">audio</span>.unlock(&quot;wood-fire&quot;);
                <span className="block text-zinc-400">ledger.pool(+₹2);</span>
              </motion.div>

              <motion.div
                style={{ x: chipParallaxX }}
                animate={{ y: [-4, 5, -4] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut", delay: 1.1 }}
                className="pointer-events-none absolute right-4 top-6 hidden rounded-xl border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[10px] text-zinc-300 shadow-md backdrop-blur-md md:block"
              >
                &lt;Spring physics=&#123;60&#125; /&gt;
              </motion.div>

              {/* 3D Tilting Portrait Frame with rotating amber-to-cyan gradient ring */}
              <motion.div
                style={{ rotateX, rotateY }}
                className="relative flex size-44 items-center justify-center sm:size-48 will-change-transform"
              >
                {/* Ambient glow */}
                <div className="pointer-events-none absolute -inset-3 rounded-full bg-gradient-to-tr from-amber-500/35 via-rose-500/20 to-cyan-400/35 blur-xl" />

                {/* Rotating amber-to-cyan gradient ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full p-[3px] will-change-transform"
                  style={{
                    background:
                      "conic-gradient(from 0deg, #F59E0B, #EF4444, #06B6D4, #34D399, #F59E0B)",
                  }}
                >
                  <div className="h-full w-full rounded-full bg-[#0C0E14]" />
                </motion.div>

                {/* Frosted glass image mask */}
                <div className="relative z-10 size-[166px] overflow-hidden rounded-full border-2 border-white/25 bg-zinc-900 shadow-2xl sm:size-[182px]">
                  <img
                    src={DEVELOPER_CONFIG.heroImage}
                    alt="Tharaka Durga Reddy in front of the Adi Yogi Shiva statue"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/10" />
                </div>

                {/* Floating Micro-Badges */}
                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15, type: "spring", stiffness: 300, damping: 20 }}
                  className="absolute -bottom-1 -left-4 z-20 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-[#0A1F1C]/90 px-2.5 py-1 text-[10px] font-bold text-emerald-300 shadow-lg shadow-emerald-950/50 backdrop-blur-md"
                >
                  <BadgeCheck className="size-3.5 text-cyan-300" />
                  Verified Developer
                </motion.span>

                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.25, type: "spring", stiffness: 300, damping: 20 }}
                  className="absolute -bottom-1 -right-4 z-20 inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-[#211507]/90 px-2.5 py-1 text-[10px] font-bold text-amber-300 shadow-lg shadow-amber-950/50 backdrop-blur-md"
                >
                  <Sparkles className="size-3 text-amber-400" />
                  Lead Architect
                </motion.span>
              </motion.div>

              {/* Title & Subtitle */}
              <div className="mt-2 space-y-1">
                <p className="font-mono text-[10px] font-bold tracking-[0.26em] text-amber-300/90">
                  {DEVELOPER_CONFIG.kicker}
                </p>
                <h2 className="font-heading text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {DEVELOPER_CONFIG.name}
                </h2>
                <p className="text-xs font-medium text-zinc-300 sm:text-sm">
                  {DEVELOPER_CONFIG.role}
                </p>
              </div>
            </div>

            {/* Section 2: Animated 2x3 "System Metrics & Skills" Bento Grid */}
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <Cpu className="size-3.5 text-amber-400" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                  System Metrics &amp; Architecture
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {DEVELOPER_CONFIG.systemMetrics.map((metric, idx) => {
                  const Icon = METRIC_ICONS[metric.id as keyof typeof METRIC_ICONS] ?? ChefHat;
                  return (
                    <motion.div
                      key={metric.id}
                      initial={{ opacity: 0, y: 14, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        delay: 0.08 + idx * 0.055,
                        type: "spring",
                        stiffness: 320,
                        damping: 24,
                      }}
                      className={`rounded-2xl border bg-gradient-to-br ${metric.accent} p-3 backdrop-blur-md`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-snug text-white">
                            {metric.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-zinc-300/90">
                            {metric.description}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Interactive Tech Stack Pills */}
            <div className="mt-5 space-y-2.5">
              <p className="px-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                Core Tech Stack
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEVELOPER_CONFIG.stack.map((tech) => (
                  <motion.span
                    key={tech}
                    whileHover={{ y: -2, scale: 1.05 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 400, damping: 22 }}
                    className="cursor-default rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-zinc-200 shadow-sm backdrop-blur-md transition-colors hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-200 hover:shadow-[0_0_16px_rgba(245,158,11,0.28)]"
                  >
                    {tech}
                  </motion.span>
                ))}
              </div>
            </div>

            {/* Section 4: Working Action Buttons & Direct Links + Ping/Coffee Particle Burst */}
            <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <a
                  href={DEVELOPER_CONFIG.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTap(10)}
                  data-testid="developer-link-linkedin"
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-[#0A66C2]/60 hover:bg-[#0A66C2]/20"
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
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-pink-500/60 hover:bg-pink-500/20"
                >
                  <Instagram className="size-4 text-pink-400" />
                  Instagram
                </a>

                <a
                  href={DEVELOPER_CONFIG.phoneTel}
                  onClick={() => hapticTap(10)}
                  data-testid="developer-call-cta"
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <Phone className="size-3.5" />
                  Call Architect
                </a>

                <a
                  href={`mailto:${DEVELOPER_CONFIG.email}`}
                  onClick={() => hapticTap(10)}
                  data-testid="developer-link-email"
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20"
                >
                  <Mail className="size-3.5 text-amber-300" />
                  Email
                </a>
              </div>

              {/* Interactive "Ping Developer / Send Coffee ❤️" Button with Particle Burst */}
              <div className="relative flex justify-center">
                <AnimatePresence>
                  {coffeeBurstId > 0 && (
                    <div
                      key={coffeeBurstId}
                      className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
                    >
                      {COFFEE_PARTICLES.map((p, idx) => (
                        <motion.span
                          key={idx}
                          initial={{ x: 0, y: 0, scale: 0.5, opacity: 1, rotate: 0 }}
                          animate={{ x: p.x, y: p.y, scale: [1, 1.2, 0.4], opacity: 0, rotate: p.rot }}
                          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute left-0 top-0"
                        >
                          {p.kind === "heart" ? (
                            <Heart className="size-4 fill-rose-500 text-rose-400 drop-shadow" />
                          ) : (
                            <span
                              className="block size-2.5 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                          )}
                        </motion.span>
                      ))}
                    </div>
                  )}
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  onClick={handleSendCoffee}
                  data-testid="developer-coffee-cta"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#DC2626] via-[#EA580C] to-[#F59E0B] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-amber-950/40 transition-shadow hover:shadow-amber-500/30 sm:text-sm"
                >
                  <Coffee className="size-4" />
                  <span>Ping Developer / Send Coffee</span>
                  <span aria-hidden="true">❤️</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
