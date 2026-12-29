import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CALL_DEVELOPER_DISPLAY,
  KITCHEN_LOCATION_URL,
} from "./brand";
import { fmtDateTime } from "./format";
import type { KitchenSettings, Order } from "./types";

/** wa.me click-to-chat link — normalizes 10-digit Indian numbers to 91XXXXXXXXXX. */
export function waLink(phone: string, message: string): string {
  const raw = (phone || "").replace(/\D/g, "");
  const digits = raw.length === 10 ? `91${raw}` : raw;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatRupees(amount: number): string {
  const fixed = Math.round(amount * 100) / 100;
  return Number.isInteger(fixed) ? `₹${fixed}` : `₹${fixed.toFixed(2)}`;
}

export function itemsSummary(order: Order): string {
  return order.items
    .map((i) => `${i.qty} × ${i.name}${i.variant ? ` (${i.variant})` : ""}`)
    .join(", ");
}

/**
 * Reusable WhatsApp bill generator — used by instant `wa.me` links for customers & kitchen admin,
 * and structured cleanly as a drop-in message payload for WhatsApp Business Cloud API hooks.
 */
export function buildWhatsAppBillMessage(order: Order, settings?: KitchenSettings): string {
  const kitchenTitle = settings?.kitchen_name || BRAND_NAME;
  const locationUrl = settings?.location_url || KITCHEN_LOCATION_URL;
  const platformFee = order.platform_fee ?? settings?.platform_fee ?? 10.0;
  const paymentAppLabel = (order.payment_app || "upi").toUpperCase();
  const utrRef = order.utr || "Pending";
  const seq = order.order_sequence_for_user ?? 1;
  const cyclePos = seq % 6 === 0 ? 6 : seq % 6;
  const remainingForSixth = 6 - cyclePos;

  const itemLines = order.items.map((item) => {
    const extras = [
      item.variant || null,
      item.portion && item.portion !== "Regular" ? item.portion : null,
      item.addons && item.addons.length > 0 ? `+ ${item.addons.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const lineTotal = formatRupees(item.price * item.qty);
    return `• ${item.qty} × ${item.name}${extras ? ` (${extras})` : ""} — ${lineTotal}`;
  });

  const loyaltyLine =
    seq % 6 === 0 && order.subtotal > 1000
      ? `👑 Order ${cyclePos}/6 — VIP 6th Order Reward Applied (10% OFF + Free Delivery)!`
      : `🎁 Order ${cyclePos}/6 — ${remainingForSixth} more to unlock 10% OFF + Free Delivery`;

  const voucherLine =
    order.subtotal > 1000 || (order.loyalty_reward_unlocked || "").includes("NIKHIL100")
      ? `\n🎟️ Voucher Unlocked: *NIKHIL100* (Flat ₹100 OFF on your next order above ₹499)`
      : "";

  return [
    `🍽️ *${kitchenTitle} — ${BRAND_TAGLINE}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `🧾 *E-Receipt / Tax Invoice*`,
    `📌 *Order ID:* #NCK-${order.number}`,
    `🕒 *Date & Time:* ${fmtDateTime(order.created_at)}`,
    `👤 *Customer:* ${order.customer_name}`,
    `💳 *Payment:* Paid via UPI (${paymentAppLabel}) — Ref/UTR: *${utrRef}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `*Items Ordered:*`,
    ...itemLines,
    `━━━━━━━━━━━━━━━━━━━━`,
    `• *Item Total:* ${formatRupees(order.subtotal)}`,
    `• *Delivery Fee${order.delivery_distance_km ? ` (${order.delivery_distance_km.toFixed(1)} km)` : ""}:* ${order.delivery_fee === 0 ? "FREE 🎉" : formatRupees(order.delivery_fee)}`,
    `• *Platform & App Maintenance Fee:* ₹${platformFee.toFixed(2)}`,
    ...(order.discount > 0
      ? [`• *Discount / Coupon (${order.coupon_code || "Reward"}):* -${formatRupees(order.discount)}`]
      : []),
    `━━━━━━━━━━━━━━━━━━━━`,
    `✅ *Grand Total Paid:* *${formatRupees(order.total)}*`,
    ``,
    `${loyaltyLine}${voucherLine}`,
    ``,
    `📍 *Kitchen Location:* ${locationUrl}`,
    `🛠️ *Tech Support / Developer:* ${CALL_DEVELOPER_DISPLAY}`,
    `_Thank you for ordering with ${kitchenTitle}!_ 🙏`,
  ].join("\n");
}

/** Zero-cost WhatsApp deep-link targeting the customer's verified WhatsApp number with the complete itemized bill. */
export function customerReceiptWaUrl(order: Order, settings?: KitchenSettings): string {
  const targetPhone = order.whatsapp_number || order.customer_phone;
  return waLink(targetPhone, buildWhatsAppBillMessage(order, settings));
}

export const waMessages = {
  customerPing: (order: Order, kitchenName: string): string =>
    `Hi ${kitchenName}! Order #NCK-${order.number}\n🍽️ ${itemsSummary(order)}\n💵 Item Total: ₹${order.subtotal}${order.discount > 0 ? ` - Discount: ₹${order.discount}` : ""} + Delivery: ₹${order.delivery_fee} + Platform Fee: ₹${(order.platform_fee ?? 10).toFixed(2)} = Grand Total: ₹${order.total}\n💳 UPI (${(order.payment_app || "upi").toUpperCase()}) · Ref/UTR: ${order.utr || "Pending"}\n📍 ${order.address}\n📞 ${order.customer_phone}\nPlease confirm!`,

  accepted: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! Your order #NCK-${order.number} at ${kitchenName} is confirmed ✅\n${itemsSummary(order)}\nGrand Total Paid: ₹${order.total} (Online UPI${order.utr ? ` · UTR ${order.utr}` : ""}). Fresh on the flame now!`,

  rejected: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}, we're sorry — we can't accept order #NCK-${order.number} right now. Please call 7337331372 or message us. — ${kitchenName}`,

  outForDelivery: (order: Order): string =>
    `Hi ${order.customer_name}! Your order #NCK-${order.number} is out for delivery 🛵${order.partner_name ? ` ${order.partner_name} is on the way` : ""}.${order.live_location_url ? `\n📍 Live Location: ${order.live_location_url}` : ""} Enjoy your meal!`,

  trackDeliveryPing: (order: Order, kitchenName: string): string =>
    `Hi${order.partner_name ? ` ${order.partner_name}` : ""}, I'm tracking my ${kitchenName} Order #NCK-${order.number} (to ${order.address}). Please share your live WhatsApp location!`,

  partnerDispatch: (order: Order, kitchenName: string): string =>
    `🛵 Delivery assignment — Order #NCK-${order.number} · ${kitchenName}\n\n📦 ${itemsSummary(order)}\n✅ Paid Online (UPI · ₹${order.total})\n\n👤 ${order.customer_name}\n📞 ${order.customer_phone}\n📍 ${order.address}\n🏠 Pickup: ${KITCHEN_LOCATION_URL}${order.note ? `\n📝 ${order.note}` : ""}`,

  riderPing: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! I'm ${order.partner_name ?? "your delivery partner"} from ${kitchenName}, arriving with order #NCK-${order.number}. 🛵`,
};
