import { KITCHEN_LOCATION_URL } from "./brand";
import type { Order } from "./types";

/** wa.me click-to-chat link — normalizes 10-digit Indian numbers to 91XXXXXXXXXX. */
export function waLink(phone: string, message: string): string {
  const raw = (phone || "").replace(/\D/g, "");
  const digits = raw.length === 10 ? `91${raw}` : raw;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function itemsSummary(order: Order): string {
  return order.items
    .map((i) => `${i.qty}× ${i.name}${i.variant ? ` (${i.variant})` : ""}`)
    .join(", ");
}

export const waMessages = {
  customerPing: (order: Order, kitchenName: string): string =>
    `Hi ${kitchenName}! Order #${order.number}\n🍽️ ${itemsSummary(order)}\n💵 Subtotal: ₹${order.subtotal}${order.discount > 0 ? ` - Discount: ₹${order.discount}` : ""} + Delivery Fee: ₹${order.delivery_fee} = Paid Total: ₹${order.total}\n💳 UPI (${(order.payment_app || "upi").toUpperCase()}) · Ref/UTR: ${order.utr || "Pending"}\n📍 ${order.address}\n📞 ${order.customer_phone}\nPlease confirm!`,

  accepted: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! Your order #${order.number} at ${kitchenName} is confirmed ✅\n${itemsSummary(order)}\nTotal: ₹${order.total} (Online UPI${order.utr ? ` · UTR ${order.utr}` : ""}). Fresh on the flame now!`,

  rejected: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}, we're sorry — we can't accept order #${order.number} right now. Please call 7337331372 or message us. — ${kitchenName}`,

  outForDelivery: (order: Order): string =>
    `Hi ${order.customer_name}! Your order #${order.number} is out for delivery 🛵${order.partner_name ? ` ${order.partner_name} is on the way` : ""}.${order.live_location_url ? `\n📍 Live Location: ${order.live_location_url}` : ""} Enjoy your meal!`,

  trackDeliveryPing: (order: Order, kitchenName: string): string =>
    `Hi${order.partner_name ? ` ${order.partner_name}` : ""}, I'm tracking my ${kitchenName} Order #${order.number} (to ${order.address}). Please share your live WhatsApp location!`,

  partnerDispatch: (order: Order, kitchenName: string): string =>
    `🛵 Delivery assignment — Order #${order.number} · ${kitchenName}\n\n📦 ${itemsSummary(order)}\n✅ Paid Online (UPI · ₹${order.total})\n\n👤 ${order.customer_name}\n📞 ${order.customer_phone}\n📍 ${order.address}\n🏠 Pickup: ${KITCHEN_LOCATION_URL}${order.note ? `\n📝 ${order.note}` : ""}`,

  riderPing: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! I'm ${order.partner_name ?? "your delivery partner"} from ${kitchenName}, arriving with order #${order.number}. 🛵`,
};
