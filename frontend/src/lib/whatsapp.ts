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
    `Hi ${kitchenName}! Order #${order.number}\n🍽️ ${itemsSummary(order)}\n💵 Subtotal: ₹${order.subtotal} + Delivery Fee: ₹${order.delivery_fee} = Total: ₹${order.total}\n📍 ${order.address}\n📞 ${order.customer_phone}\nPlease confirm!`,

  accepted: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! Your order #${order.number} at ${kitchenName} is confirmed ✅\n${itemsSummary(order)}\nSubtotal ₹${order.subtotal} + ₹${order.delivery_fee} Delivery = Total ₹${order.total} (${order.payment_method === "cod" ? "Cash on delivery" : "UPI on delivery"}). Fresh on the flame now!`,

  rejected: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}, we're sorry — we can't accept order #${order.number} right now. Please call 7337331372 or message us to reschedule. — ${kitchenName}`,

  outForDelivery: (order: Order): string =>
    `Hi ${order.customer_name}! Your order #${order.number} is out for delivery 🛵${order.partner_name ? ` ${order.partner_name} is on the way` : ""}. Total: ₹${order.total} (incl. ₹${order.delivery_fee} delivery fee). Please keep ${order.payment_method === "cod" ? `₹${order.total} cash ready` : `your UPI app ready for ₹${order.total}`}. Enjoy!`,

  partnerDispatch: (order: Order, kitchenName: string): string =>
    `🛵 Delivery assignment — Order #${order.number} · ${kitchenName}\n\n📦 ${itemsSummary(order)}\n💰 Collect ₹${order.total} (incl. ₹${order.delivery_fee} delivery, ${order.payment_method === "cod" ? "CASH" : "UPI"})\n\n👤 ${order.customer_name}\n📞 ${order.customer_phone}\n📍 ${order.address}${order.note ? `\n📝 ${order.note}` : ""}`,

  riderPing: (order: Order, kitchenName: string): string =>
    `Hi ${order.customer_name}! I'm ${order.partner_name ?? "your delivery partner"} from ${kitchenName}, arriving with order #${order.number}. 🛵`,
};
