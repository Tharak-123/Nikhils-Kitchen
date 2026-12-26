import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ExternalLink, MapPin, Phone } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import DeveloperSheet from "@/components/DeveloperSheet";
import { useHiluxScroll } from "@/components/HiluxMobileKitchen";
import WhatsAppButton from "@/components/WhatsAppButton";
import { buttonVariants } from "@/components/ui/button";
import { DEVELOPER_CONFIG } from "@/data/developerConfig";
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

interface FooterProps {
  settings?: KitchenSettings;
}

export default function Footer({ settings }: FooterProps) {
  const [devSheetOpen, setDevSheetOpen] = useState(false);
  const { isDriving, triggerDrive } = useHiluxScroll();
  const kitchenName = settings?.kitchen_name ?? BRAND_NAME;

  return (
    <>
      <footer className="border-t border-border bg-secondary/30" data-testid="site-footer">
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
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              transition={{
                opacity: { duration: 0.8, ease: [0.32, 0.72, 0, 1] },
                y: { duration: 0.8, ease: [0.32, 0.72, 0, 1] },
                scale: { type: "spring", stiffness: 360, damping: 24 },
              }}
              onClick={() => {
                hapticTap(10);
                setDevSheetOpen(true);
              }}
              data-testid="footer-developer-credit"
              className="group relative inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/70 px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-[20px] transition-colors hover:border-amber-500/40 hover:text-foreground will-change-transform"
            >
              <span className="pointer-events-none absolute -inset-1 -z-10 rounded-full bg-gradient-to-r from-[#DC2626]/0 via-[#F59E0B]/0 to-[#DC2626]/0 opacity-0 blur-md transition-opacity duration-300 group-hover:from-[#DC2626]/30 group-hover:via-[#F59E0B]/25 group-hover:to-[#DC2626]/30 group-hover:opacity-100" />
              <span>Engineered with ❤️ by {DEVELOPER_CONFIG.shortName}</span>
            </motion.button>
          </div>
        </div>
      </footer>

      <DeveloperSheet open={devSheetOpen} onClose={() => setDevSheetOpen(false)} />
    </>
  );
}
