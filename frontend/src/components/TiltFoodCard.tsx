import { useRef, type MouseEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { Clock, Flame, Minus, Plus, SlidersHorizontal, Star } from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import DishMediaPreview, { FALLBACK_DISH_IMG } from "@/components/DishMediaPreview";
import { useCart } from "@/components/CartContext";
import { useFlyToCart } from "@/components/FlyToCartLayer";
import { hapticTap } from "@/lib/haptics";
import { inr } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const TILT_SPRING = { stiffness: 160, damping: 16, mass: 0.12 };

function estPrepLabel(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("bread") || c.includes("egg")) return "12m";
  if (c.includes("starter") || c.includes("rice") || c.includes("noodles")) return "18m";
  if (c.includes("tandoori")) return "22m";
  return "25m";
}

/**
 * Modern iOS-inspired food card:
 * - Edge-to-edge 16:10 2s looping video showcase with verified poster
 * - Frosted glassmorphic badges (diet, rating, prep time, bestseller, spice)
 * - Tactile spring tap (scale 0.97) + morphing Add / Stepper pill
 */
export default function TiltFoodCard({
  item,
  featured = false,
  onSelect,
}: {
  item: MenuItem;
  featured?: boolean;
  onSelect?: (item: MenuItem) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const { lines, add, setQty } = useCart();
  const { triggerFly, triggerRemoveBlast } = useFlyToCart();

  const matchingLines = lines.filter((l) => l.item.id === item.id);
  const totalQty = matchingLines.reduce((sum, l) => sum + l.qty, 0);
  const defaultLine = matchingLines[0];

  const hasVariants = !!(item.variants && item.variants.length > 0);
  const variants = item.variants ?? [];
  const rating = item.is_special ? "4.9" : "4.7";
  const prepTime = estPrepLabel(item.category);
  const previewImg = item.image_url || FALLBACK_DISH_IMG;

  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [4, -4]), TILT_SPRING);
  const rotateY = useSpring(useTransform(mx, [0, 1], [-4, 4]), TILT_SPRING);
  const glare = useTransform(() =>
    `radial-gradient(circle at ${mx.get() * 100}% ${my.get() * 100}%, rgba(255,255,255,0.11), transparent 55%)`,
  );

  const onMove = (e: MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set((e.clientX - rect.left) / rect.width);
    my.set((e.clientY - rect.top) / rect.height);
  };

  const handleQuickAdd = (e: MouseEvent) => {
    e.stopPropagation();
    if (!item.is_available) return;
    hapticTap(10);
    triggerFly(thumbRef.current, previewImg, item.name);
    add(item);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
      className={cn("relative h-full [perspective:1200px]", featured && "sm:col-span-2")}
    >
      <motion.div
        ref={ref}
        whileTap={{ scale: 0.97 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        onClick={() => {
          if (onSelect) {
            hapticTap(8);
            onSelect(item);
          }
        }}
        onMouseMove={onMove}
        onMouseLeave={() => {
          mx.set(0.5);
          my.set(0.5);
        }}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={cn(
          "group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-black/[0.08] bg-card shadow-[0_12px_32px_-12px_rgba(0,0,0,0.18)] transition-shadow hover:shadow-[0_20px_44px_-12px_rgba(220,38,38,0.22)] dark:border-white/[0.16] dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.75)] will-change-transform",
          onSelect && "cursor-pointer",
        )}
        data-testid={`food-card-${item.id}`}
      >
        {/* Edge-to-edge 16:10 photo + 2s looping culinary video preview */}
        <div ref={thumbRef} className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          <DishMediaPreview
            name={item.name}
            imageUrl={previewImg}
            videoUrl={item.video_url}
            isAvailable={item.is_available}
            imgClassName="group-hover:scale-105"
            showLiveBadge={true}
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/25" />

          {/* Top-left frosted diet + rating pills */}
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <span
              title={item.is_veg ? "Vegetarian" : "Non-vegetarian"}
              className="flex size-6 items-center justify-center rounded-full border border-white/25 bg-black/50 backdrop-blur-[18px]"
            >
              <span
                className={cn(
                  "flex size-3.5 items-center justify-center rounded-[3px] border",
                  item.is_veg ? "border-emerald-400" : "border-red-400",
                )}
              >
                <span className={cn("size-1.5 rounded-full", item.is_veg ? "bg-emerald-400" : "bg-red-400")} />
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/50 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-[18px]">
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="tabular-nums">{rating}</span>
            </span>
          </div>

          {/* Top-right frosted prep time, bestseller & spice pills */}
          <div className="absolute right-3 top-3 flex flex-wrap justify-end gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-[18px]">
              <Clock className="size-3 text-white/80" />
              <span className="tabular-nums">{prepTime}</span>
            </span>
            {item.is_special && item.is_available && (
              <span className="rounded-full border border-white/25 bg-primary/90 px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-lg backdrop-blur-[18px]">
                Bestseller
              </span>
            )}
            {item.is_available && item.spice_level >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-orange-300 backdrop-blur-[18px]">
                <Flame className="size-3 text-orange-400" fill="currentColor" />
                Spicy
              </span>
            )}
          </div>

          {!item.is_available && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/65 backdrop-blur-[3px]">
              <span className="rounded-full border border-red-500/40 bg-red-950/90 px-3.5 py-1 text-xs font-semibold tracking-wide text-red-200">
                Sold out · back soon
              </span>
            </div>
          )}
        </div>

        {/* Card content */}
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading text-[16px] font-bold leading-snug tracking-tight text-foreground">
              {item.name}
            </h3>
            {onSelect && item.is_available && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/80 bg-secondary/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                <SlidersHorizontal className="size-2.5" />
                {hasVariants ? variants.map((v) => v.label).join(" / ") : "Customize"}
              </span>
            )}
          </div>

          <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {item.description}
          </p>

          <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
            <div>
              <div className="tabular-nums font-mono text-base font-bold text-primary">
                {variants.length > 1 ? (
                  <span className={item.is_special ? "price-shine-text" : undefined}>
                    {inr(variants[0].price)} – {inr(variants[variants.length - 1].price)}
                  </span>
                ) : (
                  <AnimatedPrice
                    value={item.price}
                    shine={item.is_special}
                    pulse={item.is_special}
                    popOnChange={false}
                  />
                )}
              </div>
              {item.spice_level > 0 && (
                <div className="mt-0.5 flex gap-0.5" title={`Spice level ${item.spice_level}/3`}>
                  {Array.from({ length: item.spice_level }).map((_, i) => (
                    <Flame key={i} className="size-3 text-orange-500" fill="currentColor" />
                  ))}
                </div>
              )}
            </div>

            {item.is_available && (
              <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                <AnimatePresence mode="wait" initial={false}>
                  {totalQty === 0 || !defaultLine ? (
                    <motion.button
                      key="add-pill"
                      type="button"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      whileTap={{ scale: 0.94 }}
                      transition={{ type: "spring", stiffness: 450, damping: 26 }}
                      onClick={handleQuickAdd}
                      data-testid={`food-card-add-${item.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-md shadow-primary/25 hover:brightness-110"
                    >
                      <span>Add</span>
                      <Plus className="size-3.5" />
                    </motion.button>
                  ) : (
                    <motion.div
                      key="stepper-pill"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 450, damping: 26 }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-1.5 text-foreground shadow-sm backdrop-blur"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => {
                          hapticTap(8);
                          if (defaultLine.qty <= 1) {
                            triggerRemoveBlast(thumbRef.current, previewImg, item.name);
                          }
                          setQty(defaultLine.lineKey, defaultLine.qty - 1);
                        }}
                        data-testid={`food-card-dec-${item.id}`}
                        aria-label={`Remove one ${item.name}`}
                        className="flex size-6 items-center justify-center rounded-full bg-card text-foreground shadow-sm hover:bg-secondary"
                      >
                        <Minus className="size-3" />
                      </motion.button>
                      <span
                        className="tabular-nums min-w-4 text-center font-mono text-xs font-bold text-primary"
                        data-testid={`food-card-qty-${item.id}`}
                      >
                        {totalQty}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={handleQuickAdd}
                        data-testid={`food-card-inc-${item.id}`}
                        aria-label={`Add one more ${item.name}`}
                        className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm hover:brightness-110"
                      >
                        <Plus className="size-3" />
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        <motion.div style={{ backgroundImage: glare }} className="pointer-events-none absolute inset-0" />
      </motion.div>
    </motion.div>
  );
}
