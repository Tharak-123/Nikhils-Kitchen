import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Search, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AnimatedPrice from "@/components/AnimatedPrice";
import ComboTrayBuilder from "@/components/ComboTrayBuilder";
import DishBottomSheet from "@/components/DishBottomSheet";
import Footer from "@/components/Footer";
import LiveActivityPill from "@/components/LiveActivityPill";
import NavigationHeader from "@/components/NavigationHeader";
import RewardsSection from "@/components/RewardsSection";
import TiltFoodCard from "@/components/TiltFoodCard";
import { useCart } from "@/components/CartContext";
import { apiGet } from "@/lib/api";
import { hapticTap } from "@/lib/haptics";
import type { KitchenSettings, MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";

type DietFilter = "all" | "veg" | "nonveg";

export default function Menu() {
  const navigate = useNavigate();
  const { count, subtotal, lastAddedAt } = useCart();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [diet, setDiet] = useState<DietFilter>("all");
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const { data: items, isPending, isError } = useQuery({
    queryKey: ["menu"],
    queryFn: () => apiGet<MenuItem[]>("/menu"),
    staleTime: 60_000,
  });

  const categories = useMemo(
    () => ["All", ...Array.from(new Set((items ?? []).map((i) => i.category)))],
    [items],
  );

  const filtered = useMemo(() => {
    let list = items ?? [];
    if (category !== "All") list = list.filter((i) => i.category === category);
    if (diet === "veg") list = list.filter((i) => i.is_veg);
    if (diet === "nonveg") list = list.filter((i) => !i.is_veg);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((i) => `${i.name} ${i.description} ${i.category}`.toLowerCase().includes(q));
    return list;
  }, [items, category, diet, search]);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">
              Quality Matters... · {items?.length ?? 97} dishes
            </p>
            <h1 className="font-heading text-4xl font-black tracking-tight text-foreground">The Menu</h1>
          </div>
          <LiveActivityPill settings={settings} menu={items} />
        </div>

        {/* Controls */}
        <div className="ios-glass sticky top-16 z-30 -mx-4 space-y-3 border-y border-border/60 px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search biryani, tandoori, noodles, curry, naan…"
                className="rounded-full border-border bg-card pl-9"
                data-testid="menu-search-input"
              />
            </div>

            {/* Veg / Non-Veg / All segmented control */}
            <div className="inline-flex items-center rounded-full border border-border bg-card p-1" data-testid="menu-veg-toggle">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "veg", label: "🟢 Veg" },
                  { key: "nonveg", label: "🔴 Non-Veg" },
                ] as const
              ).map((opt) => (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => {
                    hapticTap(10);
                    setDiet(opt.key);
                  }}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-all",
                    diet === opt.key
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
            {categories.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => {
                  hapticTap(8);
                  setCategory(c);
                }}
                data-testid={`menu-category-filter-${c.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all sm:text-sm",
                  category === c
                    ? "border-primary bg-primary/15 text-primary shadow-sm"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Menu grid */}
        {isPending ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
            The menu didn&apos;t load just now — refresh in a moment.
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
            Nothing matches that craving — try another search or category.
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${category}-${diet}`}
              initial={{ opacity: 0.6, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filtered.map((item) => (
                <TiltFoodCard
                  key={item.id}
                  item={item}
                  onSelect={setSelectedDish}
                />
              ))}
            </motion.div>
          </AnimatePresence>
        )}

        {/* Interactive Build Your Box */}
        {items && items.length > 0 && <ComboTrayBuilder items={items} />}

        {/* Rewards & Coupons */}
        <RewardsSection compact />
      </main>

      {/* Desktop floating cart pill */}
      {count > 0 && (
        <motion.div
          key={`desk-pill-${lastAddedAt}`}
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: lastAddedAt > 0 ? [1, 1.06, 1] : 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          className="fixed bottom-6 right-6 z-40 hidden lg:block"
        >
          <Button
            type="button"
            size="lg"
            onClick={() => {
              hapticTap(10);
              navigate("/checkout");
            }}
            data-testid="floating-cart-pill"
            className="gap-3 rounded-full px-6 shadow-2xl shadow-primary/35"
          >
            <ShoppingBag className="size-4" />
            <AnimatedPrice value={subtotal} className="text-primary-foreground" />
            <span className="text-sm opacity-90">· Review plate →</span>
          </Button>
        </motion.div>
      )}

      <Footer settings={settings} />

      <DishBottomSheet item={selectedDish} onClose={() => setSelectedDish(null)} />
    </div>
  );
}
