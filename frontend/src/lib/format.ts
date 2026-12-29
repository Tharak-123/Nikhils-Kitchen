import type { OrderStatus } from "./types";

export function inr(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);
}

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "New order",
  accepted: "Accepted",
  preparing: "In the kitchen",
  ready: "Ready to go",
  out_for_delivery: "Out for delivery",
  reached_location: "Reached location",
  delivered: "Delivered",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const PAYMENT_LABELS: Record<string, string> = {
  upi: "Online UPI",
  paytm: "Paytm UPI",
  gpay: "Google Pay (GPay)",
  phonepe: "PhonePe UPI",
};
