import { useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle2,
  Crown,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  ReceiptText,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import AnimatedPrice from "@/components/AnimatedPrice";
import BrandLogo from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  BRAND_LOGO_PRIMARY,
  BRAND_NAME,
  BRAND_TAGLINE,
  CALL_DEVELOPER_DISPLAY,
  KITCHEN_LOCATION_URL,
} from "@/lib/brand";
import { fmtDateTime, inr } from "@/lib/format";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { customerReceiptWaUrl } from "@/lib/whatsapp";
import type { KitchenSettings, Order } from "@/lib/types";

interface ReceiptCardProps {
  order: Order;
  settings?: KitchenSettings;
}

/** Generates a crisp downloadable PNG E-Receipt on canvas with logo & itemized breakdown. */
async function renderReceiptPng(order: Order, settings?: KitchenSettings): Promise<Blob> {
  const width = 760;
  const lineHeight = 36;
  const extraHeight = order.items.length * lineHeight;
  const height = 740 + extraHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");

  // Dark charcoal card backdrop with crimson top accent
  ctx.fillStyle = "#111318";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#DC2626";
  ctx.fillRect(0, 0, width, 12);

  // Load 104075.png if available
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = BRAND_LOGO_PRIMARY;
    });
    ctx.drawImage(img, 44, 36, 76, 76);
  } catch {
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.arc(82, 74, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(settings?.kitchen_name || BRAND_NAME, 138, 68);
  ctx.fillStyle = "#FB923C";
  ctx.font = "600 15px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(BRAND_TAGLINE, 138, 96);

  ctx.fillStyle = "#10B981";
  ctx.font = "bold 16px monospace";
  ctx.fillText(`#NCK-${order.number}`, 44, 154);

  ctx.fillStyle = "#A1A1AA";
  ctx.font = "14px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(`Date: ${fmtDateTime(order.created_at)}`, 44, 180);
  ctx.fillText(`Customer: ${order.customer_name} (${order.whatsapp_number || order.customer_phone})`, 44, 204);
  ctx.fillText(
    `Paid via UPI (${(order.payment_app || "upi").toUpperCase()}) · UTR: ${order.utr || "Verified"}`,
    44,
    228,
  );

  // Divider
  ctx.strokeStyle = "#27272A";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(44, 250);
  ctx.lineTo(width - 44, 250);
  ctx.stroke();

  let y = 288;
  ctx.fillStyle = "#F4F4F5";
  ctx.font = "bold 15px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("ITEMIZED INVOICE", 44, y);
  y += 32;

  for (const it of order.items) {
    ctx.fillStyle = "#E4E4E7";
    ctx.font = "15px -apple-system, BlinkMacSystemFont, sans-serif";
    const label = `${it.qty} × ${it.name}${it.variant ? ` (${it.variant})` : ""}`;
    ctx.fillText(label.slice(0, 48), 44, y);
    ctx.font = "bold 15px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`₹${Math.round(it.price * it.qty)}`, width - 44, y);
    ctx.textAlign = "left";
    y += lineHeight;
  }

  ctx.strokeStyle = "#27272A";
  ctx.beginPath();
  ctx.moveTo(44, y + 6);
  ctx.lineTo(width - 44, y + 6);
  ctx.stroke();
  y += 38;

  const platformFee = order.platform_fee ?? 10.0;
  const rows: Array<[string, string, string?]> = [
    ["Item Total", `₹${Math.round(order.subtotal)}`],
    ["Delivery Fee", order.delivery_fee === 0 ? "FREE" : `₹${Math.round(order.delivery_fee)}`],
    ["Platform & App Maintenance Fee", `₹${platformFee.toFixed(2)}`],
  ];
  if (order.discount > 0) {
    rows.push([
      `Discount (${order.coupon_code || "Reward"})`,
      `-₹${Math.round(order.discount)}`,
      "#34D399",
    ]);
  }

  for (const [label, val, col] of rows) {
    ctx.fillStyle = col || "#A1A1AA";
    ctx.font = "15px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(label, 44, y);
    ctx.font = "600 15px monospace";
    ctx.textAlign = "right";
    ctx.fillText(val, width - 44, y);
    ctx.textAlign = "left";
    y += 30;
  }

  y += 10;
  ctx.fillStyle = "#18181B";
  ctx.fillRect(44, y, width - 88, 56);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 18px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("Grand Total Paid (UPI)", 62, y + 35);
  ctx.fillStyle = "#FB923C";
  ctx.font = "bold 22px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`₹${order.total}`, width - 62, y + 36);
  ctx.textAlign = "left";

  y += 88;
  const seq = order.order_sequence_for_user ?? 1;
  const cyclePos = seq % 6 === 0 ? 6 : seq % 6;
  ctx.fillStyle = "#FBBF24";
  ctx.font = "600 14px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(
    seq % 6 === 0 && order.subtotal > 1000
      ? `Order ${cyclePos}/6 — VIP 6th Order Reward Unlocked (10% OFF + Free Delivery)`
      : `Loyalty Progress: Order ${cyclePos}/6 (${6 - cyclePos} more for 10% OFF + Free Delivery)`,
    44,
    y,
  );
  y += 32;
  ctx.fillStyle = "#71717A";
  ctx.font = "13px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(`Kitchen Map: ${settings?.location_url || KITCHEN_LOCATION_URL}`, 44, y);
  ctx.fillText(`Tech Support / Developer: ${CALL_DEVELOPER_DISPLAY}`, 44, y + 22);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Export failed"))), "image/png");
  });
}

/**
 * iOS-inspired itemized E-Receipt Preview Card with instant zero-cost WhatsApp Bill deep link
 * and Download / Share PNG receipt generator.
 */
export default function ReceiptCard({ order, settings }: ReceiptCardProps) {
  const [exporting, setExporting] = useState(false);

  const platformFee = order.platform_fee ?? settings?.platform_fee ?? 10.0;
  const seq = order.order_sequence_for_user ?? 1;
  const cyclePos = seq % 6 === 0 ? 6 : seq % 6;
  const remaining = 6 - cyclePos;
  const waHref = customerReceiptWaUrl(order, settings);

  const handleDownloadOrShare = async () => {
    if (exporting) return;
    hapticTap(10);
    setExporting(true);
    try {
      const blob = await renderReceiptPng(order, settings);
      const fileName = `Nikhils-Kitchen-Bill-NCK-${order.number}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${BRAND_NAME} Bill #NCK-${order.number}`,
          text: `E-Receipt for Order #NCK-${order.number} (${inr(order.total)})`,
          files: [file],
        });
        hapticSuccess();
        toast.success("Receipt shared!");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        hapticSuccess();
        toast.success(`Downloaded ${fileName}`);
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        toast.error("Could not export receipt image");
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card
      className="overflow-hidden rounded-[26px] border border-black/[0.08] bg-card shadow-xl dark:border-white/[0.14]"
      data-testid="ios-receipt-card"
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-primary via-orange-500 to-amber-500" />
      <CardContent className="space-y-4 p-5 sm:p-6">
        {/* Header with Nikhil's Cloud Kitchen Logo */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-border pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo className="size-12 rounded-xl border border-primary/40 shadow-md" />
            <div>
              <p className="font-heading text-base font-bold text-foreground">
                {settings?.kitchen_name || BRAND_NAME}
              </p>
              <p className="text-[11px] font-medium text-amber-500 dark:text-amber-300">
                {BRAND_TAGLINE}
              </p>
              <p className="tabular-nums font-mono text-[11px] text-muted-foreground">
                #NCK-{order.number} · {fmtDateTime(order.created_at)}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
            <CheckCircle2 className="size-3.5" />
            Paid via {(order.payment_app || "UPI").toUpperCase()} · UTR {order.utr || "Verified"}
          </span>
        </div>

        {/* Itemized Invoice Lines */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <ReceiptText className="size-3.5 text-primary" />
            Itemized E-Receipt
          </p>
          <ul className="divide-y divide-border/60 rounded-2xl border border-border bg-secondary/25 px-4 text-sm">
            {order.items.map((item, idx) => (
              <li key={`${item.item_id}-${idx}`} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <span className="font-medium text-foreground">
                    <span className="tabular-nums font-mono text-primary">{item.qty} ×</span> {item.name}
                  </span>
                  {item.variant && (
                    <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      {item.variant}
                    </span>
                  )}
                </div>
                <span className="tabular-nums shrink-0 font-mono text-sm font-semibold text-foreground">
                  {inr(item.price * item.qty)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Fee Breakdown */}
        <div className="space-y-1.5 rounded-2xl border border-border bg-secondary/35 p-4 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Item Total</span>
            <span className="tabular-nums font-mono text-foreground">{inr(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>
              Delivery Fee{order.delivery_distance_km ? ` (${order.delivery_distance_km.toFixed(1)} km)` : ""}
            </span>
            <span className="tabular-nums font-mono text-foreground">
              {order.delivery_fee === 0 ? "FREE" : inr(order.delivery_fee)}
            </span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Platform &amp; App Maintenance Fee</span>
            <span className="tabular-nums font-mono text-foreground">₹{platformFee.toFixed(2)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-500">
              <span>Discount ({order.coupon_code || "Reward"})</span>
              <span className="tabular-nums font-mono">−{inr(order.discount)}</span>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2.5 text-sm font-bold text-foreground">
            <span>Grand Total Paid</span>
            <AnimatedPrice value={order.total} shine className="text-lg" />
          </div>
        </div>

        {/* Loyalty Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
          <span className="flex items-center gap-2 font-medium text-amber-600 dark:text-amber-300">
            <Crown className="size-4 shrink-0" />
            {seq % 6 === 0 && order.subtotal > 1000
              ? `Order ${cyclePos}/6 — VIP Reward Applied (10% OFF + Free Delivery)!`
              : `Order ${cyclePos}/6 — ${remaining} more to unlock 10% OFF + Free Delivery`}
          </span>
          <a
            href={settings?.location_url || KITCHEN_LOCATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <MapPin className="size-3.5" />
            Kitchen Location
            <ExternalLink className="size-3" />
          </a>
        </div>

        {/* Prominent Get Bill on WhatsApp + Download/Share Receipt Actions */}
        <div className="grid gap-3 sm:grid-cols-2">
          <motion.a
            whileTap={{ scale: 0.97 }}
            animate={{ boxShadow: ["0 0 0 0 rgba(37,211,102,0.35)", "0 0 0 10px rgba(37,211,102,0)", "0 0 0 0 rgba(37,211,102,0)"] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => hapticSuccess()}
            data-testid="get-bill-whatsapp-btn"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.01]"
          >
            <MessageCircle className="size-4 fill-current" />
            Get Bill on WhatsApp
            <ExternalLink className="size-3.5" />
          </motion.a>

          <Button
            type="button"
            variant="outline"
            disabled={exporting}
            onClick={() => void handleDownloadOrShare()}
            data-testid="download-share-receipt-btn"
            className="min-h-11 gap-2 rounded-full font-semibold"
          >
            {exporting ? (
              <Share2 className="size-4 animate-pulse" />
            ) : (
              <Download className="size-4 text-primary" />
            )}
            Download / Share Receipt
          </Button>
        </div>

        <p className="text-center text-[11px] text-muted-foreground">
          WhatsApp Target: +{(order.whatsapp_number || order.customer_phone).replace(/\D/g, "")} · Tech Support:{" "}
          <a href="tel:+918309355542" className="font-semibold text-primary hover:underline">
            {CALL_DEVELOPER_DISPLAY}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
