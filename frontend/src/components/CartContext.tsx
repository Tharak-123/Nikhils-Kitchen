import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ADDON_OPTIONS, PORTION_OPTIONS, type DishCustomization, type MenuItem } from "@/lib/types";
import { hapticTap } from "@/lib/haptics";
import { playSuccessPopSound } from "@/lib/soundEffects";

export interface CartLine {
  lineKey: string;
  item: MenuItem;
  qty: number;
  spice_level?: number;
  variant?: string;
  portion?: string;
  addons?: string[];
  unitPrice: number;
}

interface CartValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  couponCode: string | null;
  lastAddedAt: number;
  add: (item: MenuItem, custom?: DishCustomization, qtyToAdd?: number) => void;
  setQty: (keyOrItemId: string, qty: number) => void;
  remove: (keyOrItemId: string) => void;
  applyCoupon: (code: string | null) => void;
  clear: () => void;
}

const CartContext = createContext<CartValue | null>(null);
const STORAGE_KEY = "nk_cart_v2";
const COUPON_KEY = "nk_coupon_v1";

export function computeUnitPrice(item: MenuItem, custom?: DishCustomization): number {
  const matchedVariant = custom?.variant
    ? item.variants?.find((v) => v.label === custom.variant)
    : undefined;
  const basePrice = matchedVariant ? matchedVariant.price : item.price;
  const portion = PORTION_OPTIONS.find((p) => p.label === custom?.portion);
  const portionExtra = portion?.surcharge ?? 0;
  const addonsExtra = (custom?.addons ?? []).reduce((sum, name) => {
    const found = ADDON_OPTIONS.find((a) => a.name === name);
    return sum + (found?.price ?? 0);
  }, 0);
  return Math.round((basePrice + portionExtra + addonsExtra) * 100) / 100;
}

export function buildLineKey(itemId: string, custom?: DishCustomization): string {
  if (!custom) return itemId;
  const spice = custom.spice_level ?? "";
  const variant = custom.variant ?? "";
  const portion = custom.portion ?? "Regular";
  const addons = [...(custom.addons ?? [])].sort().join(",");
  if (spice === "" && variant === "" && portion === "Regular" && addons === "") return itemId;
  return `${itemId}::v${variant}::s${spice}::p${portion}::a${addons}`;
}

function hydrateLines(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem("nk_cart_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CartLine>[];
    return parsed
      .filter((l): l is Partial<CartLine> & { item: MenuItem; qty: number } => !!l.item && typeof l.qty === "number")
      .map((l) => ({
        lineKey: l.lineKey || buildLineKey(l.item.id, l),
        item: l.item,
        qty: l.qty,
        spice_level: l.spice_level,
        variant: l.variant,
        portion: l.portion,
        addons: l.addons,
        unitPrice: typeof l.unitPrice === "number" ? l.unitPrice : computeUnitPrice(l.item, l),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(hydrateLines);
  const [couponCode, setCouponCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem(COUPON_KEY);
    } catch {
      return null;
    }
  });
  const [lastAddedAt, setLastAddedAt] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // private mode
    }
  }, [lines]);

  useEffect(() => {
    try {
      if (couponCode) localStorage.setItem(COUPON_KEY, couponCode);
      else localStorage.removeItem(COUPON_KEY);
    } catch {
      // ignore
    }
  }, [couponCode]);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + l.qty * l.unitPrice, 0),
      couponCode,
      lastAddedAt,
      add: (item, custom, qtyToAdd = 1) => {
        hapticTap(10);
        playSuccessPopSound();
        setLastAddedAt(Date.now());
        const resolvedVariant =
          custom?.variant ?? (item.variants && item.variants.length > 0 ? item.variants[0].label : undefined);
        const resolvedCustom = resolvedVariant ? { ...custom, variant: resolvedVariant } : custom;
        const lineKey = buildLineKey(item.id, resolvedCustom);
        const unitPrice = computeUnitPrice(item, resolvedCustom);
        setLines((prev) => {
          const found = prev.find((l) => l.lineKey === lineKey);
          if (found) {
            return prev.map((l) =>
              l.lineKey === lineKey ? { ...l, qty: Math.min(20, l.qty + qtyToAdd) } : l,
            );
          }
          return [
            ...prev,
            {
              lineKey,
              item,
              qty: Math.min(20, Math.max(1, qtyToAdd)),
              spice_level: resolvedCustom?.spice_level,
              variant: resolvedVariant,
              portion: resolvedCustom?.portion,
              addons: resolvedCustom?.addons?.length ? [...resolvedCustom.addons] : undefined,
              unitPrice,
            },
          ];
        });
      },
      setQty: (keyOrItemId, qty) => {
        hapticTap(8);
        setLines((prev) =>
          qty <= 0
            ? prev.filter((l) => l.lineKey !== keyOrItemId && l.item.id !== keyOrItemId)
            : prev.map((l) =>
                l.lineKey === keyOrItemId || l.item.id === keyOrItemId
                  ? { ...l, qty: Math.min(20, qty) }
                  : l,
              ),
        );
      },
      remove: (keyOrItemId) => {
        hapticTap(10);
        setLines((prev) => prev.filter((l) => l.lineKey !== keyOrItemId && l.item.id !== keyOrItemId));
      },
      applyCoupon: (code) => {
        hapticTap(10);
        if (code) playSuccessPopSound();
        setCouponCode(code ? code.toUpperCase() : null);
      },
      clear: () => {
        setLines([]);
        setCouponCode(null);
      },
    }),
    [lines, couponCode, lastAddedAt],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
