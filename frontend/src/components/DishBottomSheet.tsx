import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Flame, Minus, Plus, X } from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import DishMediaPreview from "@/components/DishMediaPreview";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/CartContext";
import { useFlyToCart } from "@/components/FlyToCartLayer";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { inr } from "@/lib/format";
import { ADDON_OPTIONS, PORTION_OPTIONS, type MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const SPICE_LEVELS = [
  { level: 0, label: "Mild", desc: "Gentle aromatic warmth", glow: "rgba(16, 185, 129, 0.18)", accent: "#10B981" },
  { level: 1, label: "Medium", desc: "Balanced homestyle heat", glow: "rgba(245, 158, 11, 0.22)", accent: "#F59E0B" },
  { level: 2, label: "Fiery", desc: "Peppery chef signature", glow: "rgba(249, 115, 22, 0.28)", accent: "#F97316" },
  { level: 3, label: "Rayalaseema Spicy", desc: "Bold red chilli kick", glow: "rgba(220, 38, 38, 0.36)", accent: "#DC2626" },
] as const;

interface DishBottomSheetProps {
  item: MenuItem | null;
  onClose: () => void;
}

export default function DishBottomSheet({ item, onClose }: DishBottomSheetProps) {
  const { add } = useCart();
  const { triggerFly } = useFlyToCart();
  const thumbRef = useRef<HTMLDivElement>(null);

  const [spiceLevel, setSpiceLevel] = useState(1);
  const [variant, setVariant] = useState<string>("");
  const [portion, setPortion] = useState<string>("Regular");
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (item) {
      setSpiceLevel(Math.min(3, Math.max(0, item.spice_level ?? 1)));
      setVariant(item.variants && item.variants.length > 0 ? item.variants[0].label : "");
      setPortion("Regular");
      setAddons([]);
      setQty(1);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  const hasVariants = !!(item?.variants && item.variants.length > 0);
  const selectedVariantObj = hasVariants
    ? item?.variants?.find((v) => v.label === variant) ?? item?.variants?.[0]
    : undefined;
  const basePrice = selectedVariantObj ? selectedVariantObj.price : (item?.price ?? 0);

  const spiceMeta = SPICE_LEVELS[spiceLevel] ?? SPICE_LEVELS[1];
  const portionExtra = !hasVariants
    ? (PORTION_OPTIONS.find((p) => p.label === portion)?.surcharge ?? 0)
    : 0;
  const addonsExtra = addons.reduce(
    (sum, name) => sum + (ADDON_OPTIONS.find((a) => a.name === name)?.price ?? 0),
    0,
  );
  const unitPrice = basePrice + portionExtra + addonsExtra;
  const totalPrice = unitPrice * qty;

  const toggleAddon = (name: string) => {
    hapticTap(10);
    setAddons((prev) => (prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]));
  };

  const handleConfirm = () => {
    if (!item || !item.is_available) return;
    hapticSuccess();
    triggerFly(thumbRef.current, item.image_url, item.name);
    add(
      item,
      {
        spice_level: spiceLevel,
        variant: selectedVariantObj?.label,
        portion: !hasVariants ? portion : undefined,
        addons,
      },
      qty,
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {item && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={item.name}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: "100%", opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.5 }}
            transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
            className="relative z-10 flex max-h-[90svh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-border bg-card shadow-2xl sm:rounded-[28px]"
            style={{ boxShadow: `0 -12px 48px ${spiceMeta.glow}` }}
            data-testid={`dish-bottom-sheet-${item.id}`}
          >
            {/* Dynamic spice glow */}
            <div
              className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full blur-[72px] transition-colors duration-300"
              style={{ backgroundColor: spiceMeta.glow }}
            />

            {/* Drag handle */}
            <div className="flex items-center justify-center pt-3 pb-1">
              <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dish details"
              className="absolute right-4 top-4 z-20 flex size-8 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur hover:bg-background"
            >
              <X className="size-4" />
            </button>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-6 pt-2">
              {/* Full-width 2-second looping iOS dish preview */}
              <div className="space-y-3">
                <div
                  ref={thumbRef}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-[22px] border border-white/15 bg-muted shadow-lg"
                >
                  <DishMediaPreview
                    name={item.name}
                    imageUrl={item.image_url}
                    videoUrl={item.video_url}
                    isAvailable={item.is_available}
                    showLiveBadge={true}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                  <div className="absolute left-3 top-3 flex items-center gap-2">
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-md border bg-black/55 backdrop-blur-md",
                        item.is_veg ? "border-emerald-400" : "border-red-400",
                      )}
                    >
                      <span className={cn("size-2.5 rounded-full", item.is_veg ? "bg-emerald-400" : "bg-red-400")} />
                    </span>
                    <span className="rounded-full border border-white/20 bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                      {item.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-heading text-2xl font-bold leading-tight text-foreground">{item.name}</h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                  </div>
                  <AnimatedPrice value={basePrice} shine className="shrink-0 text-lg" />
                </div>
              </div>

              {/* Variants (Full/Family, Half/Full, Rice/Noodles, Standard/Boneless) */}
              {hasVariants && item.variants && (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-foreground">Select option</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {item.variants.map((v) => {
                      const active = (selectedVariantObj?.label ?? "") === v.label;
                      return (
                        <button
                          type="button"
                          key={v.label}
                          onClick={() => {
                            hapticTap(10);
                            setVariant(v.label);
                          }}
                          data-testid={`dish-variant-${v.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                          className={cn(
                            "flex items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition-all",
                            active
                              ? "border-primary bg-primary/10 shadow-sm"
                              : "border-border bg-secondary/30 hover:border-primary/40",
                          )}
                        >
                          <span className="text-sm font-semibold text-foreground">{v.label}</span>
                          <span className="tabular-nums font-mono text-sm font-bold text-primary">{inr(v.price)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Spice Level Slider */}
              <div className="space-y-3 rounded-2xl border border-border bg-secondary/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Spice intensity</p>
                    <p className="text-xs text-muted-foreground">{spiceMeta.desc}</p>
                  </div>
                  <motion.span
                    key={spiceMeta.label}
                    initial={{ scale: 0.9, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                    style={{ backgroundColor: spiceMeta.accent }}
                  >
                    <Flame className="size-3.5" fill="currentColor" />
                    {spiceMeta.label}
                  </motion.span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={spiceLevel}
                  onChange={(e) => {
                    hapticTap(10);
                    setSpiceLevel(Number(e.target.value));
                  }}
                  aria-label="Spice level"
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border accent-primary"
                  data-testid="dish-spice-slider"
                />
                <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                  <span>Mild</span>
                  <span>Medium</span>
                  <span>Fiery</span>
                  <span>Rayalaseema</span>
                </div>
              </div>

              {/* Portion selector (only for non-variant dishes) */}
              {!hasVariants && (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-foreground">Choose portion</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {PORTION_OPTIONS.map((opt) => {
                      const active = portion === opt.label;
                      return (
                        <button
                          type="button"
                          key={opt.label}
                          onClick={() => {
                            hapticTap(10);
                            setPortion(opt.label);
                          }}
                          data-testid={`dish-portion-${opt.label.toLowerCase()}`}
                          className={cn(
                            "flex flex-col items-start rounded-2xl border p-3 text-left transition-all",
                            active
                              ? "border-primary bg-primary/10 shadow-sm"
                              : "border-border bg-secondary/30 hover:border-primary/40",
                          )}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="text-sm font-semibold text-foreground">{opt.label}</span>
                            <span className="tabular-nums font-mono text-xs text-primary">
                              {opt.surcharge === 0 ? "Included" : `+${inr(opt.surcharge)}`}
                            </span>
                          </div>
                          <span className="mt-0.5 text-[11px] text-muted-foreground">{opt.note}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Add-ons */}
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-foreground">Kitchen pairings &amp; add-ons</p>
                <div className="grid grid-cols-2 gap-2">
                  {ADDON_OPTIONS.map((addon) => {
                    const checked = addons.includes(addon.name);
                    return (
                      <button
                        type="button"
                        key={addon.name}
                        onClick={() => toggleAddon(addon.name)}
                        data-testid={`dish-addon-${addon.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-all",
                          checked
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span className="flex items-center gap-2 truncate font-medium">
                          <span
                            className={cn(
                              "flex size-4 shrink-0 items-center justify-center rounded-md border",
                              checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                            )}
                          >
                            {checked && <Check className="size-3" />}
                          </span>
                          <span className="truncate">{addon.name}</span>
                        </span>
                        <span className="tabular-nums shrink-0 font-mono text-[11px]">+{inr(addon.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky bottom bar */}
            <div className="ios-glass flex items-center gap-3 border-t border-border px-5 py-4">
              <div className="flex items-center gap-1 rounded-full border border-border bg-secondary/60 p-1">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => {
                    hapticTap(8);
                    setQty((q) => Math.max(1, q - 1));
                  }}
                  aria-label="Decrease quantity"
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="tabular-nums min-w-6 text-center font-mono text-sm font-semibold">{qty}</span>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => {
                    hapticTap(8);
                    setQty((q) => Math.min(20, q + 1));
                  }}
                  aria-label="Increase quantity"
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={!item.is_available}
                onClick={handleConfirm}
                className="tabular-nums flex-1 rounded-full font-semibold shadow-lg shadow-primary/25"
                data-testid="dish-sheet-add-button"
              >
                {item.is_available ? `Add to plate · ${inr(totalPrice)}` : "Sold out"}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
