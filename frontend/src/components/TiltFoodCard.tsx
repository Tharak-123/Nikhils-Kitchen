import { useRef, useState, type MouseEvent } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { Flame, Minus, Plus, SlidersHorizontal } from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/CartContext";
import { useFlyToCart } from "@/components/FlyToCartLayer";
import { hapticTap } from "@/lib/haptics";
import { inr } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const TILT_SPRING = { stiffness: 150, damping: 15, mass: 0.1 };
const FALLBACK_DISH_IMG =
  "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80";

/** Ambient 3D tilt food card with shimmer/steam hover, variant pills, Fly-to-Cart, and DishBottomSheet trigger. */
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
  const { triggerFly } = useFlyToCart();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgSrc, setImgSrc] = useState(item.image_url || FALLBACK_DISH_IMG);

  const matchingLines = lines.filter((l) => l.item.id === item.id);
  const totalQty = matchingLines.reduce((sum, l) => sum + l.qty, 0);
  const defaultLine = matchingLines[0];

  const hasVariants = !!(item.variants && item.variants.length > 0);
  const variants = item.variants ?? [];

  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [6, -6]), TILT_SPRING);
  const rotateY = useSpring(useTransform(mx, [0, 1], [-6, 6]), TILT_SPRING);
  const glare = useTransform(() =>
    `radial-gradient(circle at ${mx.get() * 100}% ${my.get() * 100}%, rgba(255,255,255,0.12), transparent 55%)`,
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
    triggerFly(thumbRef.current, imgSrc, item.name);
    add(item);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
      className={cn("relative h-full [perspective:1200px]", featured && "sm:col-span-2")}
    >
      <motion.div
        ref={ref}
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
          "group relative flex h-full flex-col overflow-hidden rounded-[22px] border border-border bg-card shadow-lg transition-shadow hover:shadow-2xl hover:shadow-primary/10 will-change-transform",
          onSelect && "cursor-pointer",
        )}
        data-testid={`food-card-${item.id}`}
      >
        <div ref={thumbRef} className="relative aspect-[16/10] overflow-hidden bg-muted">
          {!imgLoaded && (
            <div className="absolute inset-0 animate-pulse bg-secondary" />
          )}
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              if (imgSrc !== FALLBACK_DISH_IMG) setImgSrc(FALLBACK_DISH_IMG);
              setImgLoaded(true);
            }}
            className={cn(
              "size-full object-cover transition-transform duration-500 group-hover:scale-105 will-change-transform",
              !imgLoaded && "opacity-0",
              imgLoaded && "opacity-100",
              !item.is_available && "grayscale",
            )}
          />

          {/* Subtle ambient steam shimmer on hover */}
          {item.is_available && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <div className="mx-auto flex h-full w-24 items-end justify-around pb-4">
                <span className="animate-steam-1 h-8 w-2 rounded-full bg-white/25 blur-sm" />
                <span className="animate-steam-2 h-10 w-2.5 rounded-full bg-white/25 blur-sm" />
                <span className="animate-steam-3 h-7 w-2 rounded-full bg-white/25 blur-sm" />
              </div>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

          {/* Veg / non-veg mark */}
          <span
            title={item.is_veg ? "Vegetarian" : "Non-vegetarian"}
            className={cn(
              "absolute left-3 top-3 flex size-5 items-center justify-center rounded-[5px] border-2 bg-black/65 backdrop-blur",
              item.is_veg ? "border-emerald-500" : "border-red-500",
            )}
          >
            <span className={cn("size-2.5 rounded-full", item.is_veg ? "bg-emerald-500" : "bg-red-500")} />
          </span>

          {/* Crisp high-contrast badges */}
          <div className="absolute right-3 top-3 flex flex-wrap justify-end gap-1.5">
            {item.is_special && item.is_available && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-lg">
                Bestseller
              </span>
            )}
            {item.is_available && item.spice_level >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-orange-300 backdrop-blur">
                <Flame className="size-3 text-orange-400" fill="currentColor" />
                Spicy
              </span>
            )}
          </div>

          {!item.is_available && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/65 backdrop-blur-[2px]">
              <span className="rounded-full bg-red-950/90 px-3 py-1 text-xs font-semibold tracking-wide text-red-200 ring-1 ring-red-500/40">
                Sold out · back soon
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading font-semibold leading-tight text-foreground">{item.name}</h3>
            {onSelect && item.is_available && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                <SlidersHorizontal className="size-2.5" />
                {hasVariants ? variants.map((v) => v.label).join(" / ") : "Customize"}
              </span>
            )}
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
          <div className="mt-auto flex items-end justify-between gap-2 pt-2">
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
            {item.is_available && totalQty === 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleQuickAdd}
                data-testid={`food-card-add-${item.id}`}
                className="gap-1.5 rounded-full shadow-sm"
              >
                <Plus className="size-4" />
                Add
              </Button>
            )}
            {item.is_available && totalQty > 0 && defaultLine && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 rounded-full border border-border bg-secondary p-1"
              >
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={() => setQty(defaultLine.lineKey, defaultLine.qty - 1)}
                  data-testid={`food-card-dec-${item.id}`}
                  aria-label={`Remove one ${item.name}`}
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="tabular-nums min-w-5 text-center font-mono text-sm font-semibold" data-testid={`food-card-qty-${item.id}`}>
                  {totalQty}
                </span>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={handleQuickAdd}
                  data-testid={`food-card-inc-${item.id}`}
                  aria-label={`Add one more ${item.name}`}
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>

        <motion.div style={{ backgroundImage: glare }} className="pointer-events-none absolute inset-0" />
      </motion.div>
    </motion.div>
  );
}
