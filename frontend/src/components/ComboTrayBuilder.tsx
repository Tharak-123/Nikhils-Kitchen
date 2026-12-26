import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Plus, Sparkles, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/CartContext";
import { useFlyToCart } from "@/components/FlyToCartLayer";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { inr } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ComboTrayBuilderProps {
  items: MenuItem[];
}

export default function ComboTrayBuilder({ items }: ComboTrayBuilderProps) {
  const { add } = useCart();
  const { triggerFly } = useFlyToCart();
  const trayRef = useRef<HTMLDivElement>(null);

  const available = useMemo(() => items.filter((i) => i.is_available), [items]);

  const mains = useMemo(
    () =>
      available.filter((i) =>
        ["Veg Biryani", "Non-Veg Biryani", "Veg Rice & Noodles", "Non-Veg Rice & Noodles"].includes(i.category),
      ),
    [available],
  );
  const starters = useMemo(
    () =>
      available.filter((i) =>
        ["Veg Starters", "Non-Veg Starters (Chicken)", "Tandoori — Veg", "Tandoori — Non-Veg"].includes(i.category),
      ),
    [available],
  );
  const desserts = useMemo(
    () => available.filter((i) => ["Indian Breads", "Veg Curries", "Egg Items"].includes(i.category)),
    [available],
  );

  const [mainId, setMainId] = useState<string>("");
  const [starterId, setStarterId] = useState<string>("");
  const [dessertId, setDessertId] = useState<string>("");

  const selectedMain = mains.find((m) => m.id === mainId) ?? null;
  const selectedStarter = starters.find((s) => s.id === starterId) ?? null;
  const selectedDessert = desserts.find((d) => d.id === dessertId) ?? null;

  const trayItems = [selectedMain, selectedStarter, selectedDessert].filter(
    (x): x is MenuItem => x !== null,
  );
  const trayTotal = trayItems.reduce((sum, x) => sum + x.price, 0);

  if (available.length < 3) return null;

  const slots = [
    { key: "main", label: "1. Biryani / Rice", options: mains.slice(0, 4), selected: selectedMain, setter: setMainId },
    { key: "starter", label: "2. Starter / Tandoori", options: starters.slice(0, 4), selected: selectedStarter, setter: setStarterId },
    { key: "dessert", label: "3. Bread / Curry / Egg", options: desserts.slice(0, 4), selected: selectedDessert, setter: setDessertId },
  ];

  const addBoxToCart = () => {
    if (trayItems.length === 0) return;
    hapticSuccess();
    triggerFly(trayRef.current, trayItems[0].image_url, "Custom Box");
    for (const dish of trayItems) {
      add(dish);
    }
    setMainId("");
    setStarterId("");
    setDessertId("");
  };

  return (
    <section
      className="rounded-[28px] border border-border bg-card/80 p-5 shadow-xl sm:p-7"
      data-testid="combo-tray-builder"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.2em] text-primary">
            <Sparkles className="size-3.5" />
            Interactive meal box
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
            Build Your Box
          </h2>
          <p className="text-sm text-muted-foreground">
            Tap a main, starter, and dessert to assemble your serving tray.
          </p>
        </div>
        {trayItems.length > 0 && (
          <Button
            type="button"
            size="lg"
            onClick={addBoxToCart}
            className="tabular-nums rounded-full shadow-lg shadow-primary/25"
            data-testid="combo-add-tray-button"
          >
            <Plus className="size-4" />
            Add {trayItems.length}-item box · {inr(trayTotal)}
          </Button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Slot pickers */}
        <div className="space-y-4">
          {slots.map((slot) => (
            <div key={slot.key} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {slot.label}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {slot.options.map((dish) => {
                  const picked = slot.selected?.id === dish.id;
                  return (
                    <button
                      type="button"
                      key={dish.id}
                      onClick={() => {
                        hapticTap(10);
                        slot.setter(picked ? "" : dish.id);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all",
                        picked
                          ? "border-primary bg-primary/10 shadow-sm"
                          : "border-border bg-secondary/40 hover:border-primary/40",
                      )}
                    >
                      <img
                        src={dish.image_url}
                        alt={dish.name}
                        className="size-11 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-foreground">{dish.name}</p>
                        <p className="tabular-nums font-mono text-xs text-primary">{inr(dish.price)}</p>
                      </div>
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border",
                          picked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                        )}
                      >
                        {picked && <Check className="size-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Matte-black serving tray */}
        <div
          ref={trayRef}
          className="relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-white/10 bg-[#111318] p-5 text-white shadow-[inset_0_2px_18px_rgba(0,0,0,0.65),0_20px_40px_rgba(0,0,0,0.35)]"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider">
              <Utensils className="size-3.5 text-primary" />
              Serving Tray
            </span>
            <span className="tabular-nums font-mono">{trayItems.length}/3 compartments</span>
          </div>

          <div className="my-4 grid min-h-44 grid-cols-3 gap-3">
            {[
              { title: "Main", item: selectedMain },
              { title: "Starter", item: selectedStarter },
              { title: "Dessert", item: selectedDessert },
            ].map((comp) => (
              <div
                key={comp.title}
                className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#181B22] p-2 text-center shadow-inner"
              >
                <AnimatePresence mode="wait">
                  {comp.item ? (
                    <motion.div
                      key={comp.item.id}
                      initial={{ scale: 0.72, y: -18, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      exit={{ scale: 0.75, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                      className="flex flex-col items-center gap-1.5 will-change-transform"
                    >
                      <img
                        src={comp.item.image_url}
                        alt={comp.item.name}
                        className="size-16 rounded-full border-2 border-white/15 object-cover shadow-lg"
                      />
                      <span className="line-clamp-2 text-[11px] font-medium leading-tight text-white">
                        {comp.item.name}
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center gap-1 text-zinc-500"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full border border-dashed border-zinc-700 text-xs">
                        +
                      </span>
                      <span className="text-[11px]">{comp.title}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
            <span className="text-zinc-400">Box subtotal</span>
            <span className="tabular-nums font-mono text-base font-bold text-[#FB923C]">
              {inr(trayTotal)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
