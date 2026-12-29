import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ExternalLink, MapPin, Phone } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { useHiluxScroll } from "@/components/HiluxMobileKitchen";
import WhatsAppButton from "@/components/WhatsAppButton";
import { buttonVariants } from "@/components/ui/button";
import { DEVELOPER_CONFIG } from "@/data/developerConfig";
import { useDeveloperModal } from "@/lib/developerModalContext";
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CALL_DEVELOPER_DISPLAY,
  CALL_DEVELOPER_TEL,
  KITCHEN_LOCATION_URL,
} from "@/lib/brand";
import { hapticTap } from "@/lib/haptics";
import { waLink } from "@/lib/whatsapp";
import type { KitchenSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FooterProps {
  settings?: KitchenSettings;
  className?: string;
}

export default function Footer({ settings, className }: FooterProps) {
  const { openDeveloperModal } = useDeveloperModal();
  const { isDriving, triggerDrive } = useHiluxScroll();
  const kitchenName = settings?.kitchen_name ?? BRAND_NAME;

  return (
    <footer
      className={cn("relative z-20 border-t border-border bg-secondary/30", className)}
      data-testid="site-footer"
    >
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isDriving}
                onClick={() => triggerDrive("up")}
                data-testid="footer-hilux-logo-btn"
                title="Tap to drive the Mobile Kitchen Hilux back up!"
                aria-label="Scroll to top with Nikhil's Mobile Cloud Kitchen Hilux"
                className="cursor-pointer rounded-xl transition-transform hover:scale-105 active:scale-95 disabled:opacity-80"
              >
                <BrandLogo className="size-12 rounded-xl border border-primary/40 shadow-md" />
              </button>
              <div>
                <p className="font-heading font-semibold text-foreground">
                  {kitchenName} · &quot;{BRAND_TAGLINE}&quot;
                </p>
                <p className="text-xs text-muted-foreground">
                  Support &amp; Catering: {settings?.support_phone || "7337331372"} (Catering Services Available)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <a
                href={settings?.location_url || KITCHEN_LOCATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="footer-directions-btn"
                className={buttonVariants({ variant: "outline", size: "sm" }) + " gap-1.5 rounded-full"}
              >
                <MapPin className="size-3.5 text-primary" />
                View on Google Maps / Get Directions
                <ExternalLink className="size-3 opacity-70" />
              </a>
              {settings?.kitchen_whatsapp && (
                <WhatsAppButton
                  href={waLink(settings.kitchen_whatsapp, `Hi ${kitchenName}!`)}
                  testid="footer-whatsapp-cta"
                >
                  WhatsApp us
                </WhatsAppButton>
              )}
              <Link
                to="/admin"
                className="text-xs text-muted-foreground hover:text-foreground"
                data-testid="footer-admin-link"
              >
                Kitchen HQ
              </Link>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center gap-3 border-t border-border/60 pt-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</span>
              <a
                href={CALL_DEVELOPER_TEL}
                data-testid="footer-call-developer"
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
              >
                <Phone className="size-3 text-emerald-500" />
                Call Developer / Tech Support: {CALL_DEVELOPER_DISPLAY}
              </a>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 24 }}
              onClick={() => {
                hapticTap(10);
                openDeveloperModal();
              }}
              data-testid="footer-developer-credit"
              className="group relative z-20 inline-flex cursor-pointer pointer-events-auto items-center gap-1.5 rounded-full border border-amber-500/35 bg-card/85 px-4 py-2 text-xs font-semibold text-foreground shadow-md backdrop-blur-xl transition-colors hover:border-amber-400/70 will-change-transform"
            >
              {/* Subtle glowing border pulse */}
              <motion.span
                aria-hidden="true"
                animate={{ opacity: [0.3, 0.75, 0.3] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute -inset-[2px] -z-10 rounded-full bg-gradient-to-r from-[#DC2626]/35 via-[#F59E0B]/40 to-[#06B6D4]/30 blur-sm"
              />
              <span>Engineered with</span>
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.24, 1, 1.16, 1] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                className="inline-block will-change-transform"
              >
                ❤️
              </motion.span>
              <span>by {DEVELOPER_CONFIG.shortName}</span>
            </motion.button>
          </div>
        </div>
      </footer>
  );
}
