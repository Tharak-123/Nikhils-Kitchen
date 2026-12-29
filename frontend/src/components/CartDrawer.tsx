import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import AnimatedPrice from "@/components/AnimatedPrice";
import BrandLogo from "@/components/BrandLogo";
import { useFlyToCart } from "@/components/FlyToCartLayer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/components/CartContext";
import { apiGet } from "@/lib/api";
import { inr } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import type { KitchenSettings } from "@/lib/types";

export default function CartDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { lines, setQty, remove, subtotal, count, clear } = useCart();
  const { triggerFly, triggerRemoveBlast } = useFlyToCart();
  const navigate = useNavigate();
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [shakingKey, setShakingKey] = useState<string | null>(null);

  const handleRemoveWithBlast = (lineKey: string, imageUrl: string, name: string) => {
    const rowEl = rowRefs.current[lineKey] ?? null;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      remove(lineKey);
      return;
    }
    setShakingKey(lineKey);
    triggerRemoveBlast(rowEl, imageUrl, name);
    setTimeout(() => {
      remove(lineKey);
      setShakingKey((cur) => (cur === lineKey ? null : cur));
    }, 380);
  };
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<KitchenSettings>("/settings"),
    staleTime: 60_000,
  });

  const deliveryFeeAmount = settings?.delivery_fee ?? 25;
  const platformFee = settings?.platform_fee ?? 10.0;
  const freeAbove = settings?.free_delivery_above ?? 0;
  const fee = freeAbove > 0 && subtotal >= freeAbove ? 0 : deliveryFeeAmount;
  const total = subtotal + fee + platformFee;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="ios-glass flex w-full max-w-md flex-col gap-0 border-l border-border p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="flex items-center gap-2.5 font-heading">
            <BrandLogo className="size-7 rounded-full border border-primary/40" />
            <ShoppingBag className="size-4 text-primary" />
            Your plate
            {count > 0 && (
              <span className="tabular-nums font-mono text-sm font-normal text-muted-foreground">
                · {count} items
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="text-5xl">🍽️</span>
            <p className="font-medium text-foreground">Your plate is empty</p>
            <p className="text-sm text-muted-foreground">Add something delicious from the menu.</p>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                hapticTap(10);
                onOpenChange(false);
                navigate("/menu");
              }}
              data-testid="cart-browse-menu-button"
            >
              Browse the menu
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              <AnimatePresence initial={false}>
                {lines.map(({ lineKey, item, qty, variant, portion, spice_level, addons, unitPrice }) => (
                  <motion.div
                    key={lineKey}
                    layout
                    ref={(el) => {
                      rowRefs.current[lineKey] = el;
                    }}
                    animate={
                      shakingKey === lineKey
                        ? { x: [0, -3, 3, -2, 2, 0], scale: [1, 0.98, 1] }
                        : { opacity: 1, height: "auto" }
                    }
                    exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0, overflow: "hidden" }}
                    transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm"
                    data-testid={`cart-item-row-${item.id}`}
                  >
                    {item.image_url && <img src={item.image_url} alt="" className="size-12 rounded-xl object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                      {variant || (portion && portion !== "Regular") || typeof spice_level === "number" || (addons && addons.length > 0) ? (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {[
                            variant ?? null,
                            portion && portion !== "Regular" ? portion : null,
                            typeof spice_level === "number" ? `Spice ${spice_level}/3` : null,
                            addons?.length ? addons.join(", ") : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                      <p className="tabular-nums font-mono text-xs text-primary">{inr(unitPrice)}</p>
                    </div>
                    <div className="flex items-center gap-1 rounded-full border border-border bg-secondary p-0.5">
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => {
                          if (qty <= 1) {
                            handleRemoveWithBlast(lineKey, item.image_url, item.name);
                          } else {
                            setQty(lineKey, qty - 1);
                          }
                        }}
                        data-testid={`cart-item-dec-${item.id}`}
                        aria-label={`Less ${item.name}`}
                      >
                        <Minus className="size-3" />
                      </Button>
                      <span className="tabular-nums min-w-4 text-center font-mono text-xs">{qty}</span>
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => {
                          triggerFly(rowRefs.current[lineKey] ?? null, item.image_url, item.name);
                          setQty(lineKey, qty + 1);
                        }}
                        data-testid={`cart-item-inc-${item.id}`}
                        aria-label={`More ${item.name}`}
                      >
                        <Plus className="size-3" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveWithBlast(lineKey, item.image_url, item.name)}
                      data-testid={`cart-item-remove-${item.id}`}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </motion.div>
                ))}
              </AnimatePresence>
              {freeAbove > 0 && subtotal < freeAbove && (
                <p className="tabular-nums rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-xs text-primary">
                  Add {inr(freeAbove - subtotal)} more for free delivery
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-border px-5 py-4">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums font-mono">{inr(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Delivery fee (from ₹{deliveryFeeAmount} · 0–2 km)</span>
                <span className="tabular-nums font-mono">{fee === 0 ? "FREE" : inr(fee)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Platform &amp; App Maintenance Fee</span>
                <span className="tabular-nums font-mono">₹{platformFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-heading font-semibold">
                <span>Total (UPI)</span>
                <span data-testid="cart-total-amount">
                  <AnimatedPrice value={total} shine className="text-lg" />
                </span>
              </div>
              <Button
                type="button"
                className="w-full rounded-full"
                size="lg"
                onClick={() => {
                  hapticTap(10);
                  onOpenChange(false);
                  navigate("/checkout");
                }}
                data-testid="cart-checkout-button"
              >
                Proceed to checkout
              </Button>
              <Button type="button" variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={clear}>
                Clear plate
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
