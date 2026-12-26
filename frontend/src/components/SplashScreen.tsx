import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import BrandLogo from "@/components/BrandLogo";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";

/** Brief, non-blocking iOS splash screen showcasing the Nikhil's Cloud Kitchen logo. */
export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem("nk_splash_seen");
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem("nk_splash_seen", "1");
      } catch {
        // ignore
      }
    }, 800);
    return () => clearTimeout(t);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-4 bg-[#0D0F12] text-white"
        >
          <motion.div
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="flex flex-col items-center gap-3"
          >
            <BrandLogo className="size-24 rounded-full border-2 border-[#DC2626]/60 shadow-2xl shadow-[#DC2626]/40" />
            <h1 className="font-heading text-2xl font-black tracking-tight text-white">{BRAND_NAME}</h1>
            <p className="font-mono text-xs uppercase tracking-[0.28em] text-[#FB923C]">
              {BRAND_TAGLINE}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
