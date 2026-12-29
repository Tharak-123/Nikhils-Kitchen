import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useDeliverySync } from "@/lib/deliverySync";
import { STATUS_LABELS } from "@/lib/format";
import { playCustomerStatusChime } from "@/lib/soundEffects";
import type { OrderStatus } from "@/lib/types";

/**
 * Listens globally to the shared Delivery Sync bus so customers browsing /menu or /orders
 * still hear live stage chimes and see instant toast updates (when not on /orders/:id,
 * which handles its own local stage audio & toast).
 */
export default function CustomerNotificationSync() {
  const { pathname } = useLocation();
  const demoSync = useDeliverySync();
  const prevAtRef = useRef<number>(demoSync?.updatedAt ?? 0);
  const prevStatusRef = useRef<OrderStatus | undefined>(demoSync?.status);
  const prevIssueAtRef = useRef<number | undefined>(demoSync?.issueAt);

  useEffect(() => {
    if (!demoSync) return;
    if (pathname.startsWith("/orders/")) {
      // OrderTrack handles chimes & toasts directly when active
      prevAtRef.current = demoSync.updatedAt;
      prevStatusRef.current = demoSync.status;
      prevIssueAtRef.current = demoSync.issueAt;
      return;
    }
    if (demoSync.updatedAt === prevAtRef.current) return;
    prevAtRef.current = demoSync.updatedAt;

    if (demoSync.status && demoSync.status !== prevStatusRef.current) {
      prevStatusRef.current = demoSync.status;
      playCustomerStatusChime(demoSync.status);
      toast.success(`Live Kitchen Update: ${STATUS_LABELS[demoSync.status]}`);
    }
    if (demoSync.issueNote && demoSync.issueAt && demoSync.issueAt !== prevIssueAtRef.current) {
      prevIssueAtRef.current = demoSync.issueAt;
      toast.info(`Delivery Partner Update: ${demoSync.issueNote}`);
    }
  }, [demoSync, pathname]);

  return null;
}
