import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<OrderStatus, string> = {
  placed: "bg-[#451A03] text-[#FED7AA] border-[#FDBA74]/30",
  accepted: "bg-[#1E293B] text-[#93C5FD] border-[#60A5FA]/30",
  preparing: "bg-[#1E293B] text-[#93C5FD] border-[#60A5FA]/30",
  ready: "bg-[#14532D] text-[#BBF7D0] border-[#4ADE80]/30",
  out_for_delivery: "bg-[#064E3B] text-[#A7F3D0] border-[#6EE7B7]/30",
  reached_location: "bg-[#065F46] text-[#A7F3D0] border-[#34D399]/35",
  delivered: "bg-[#064E3B] text-[#A7F3D0] border-[#6EE7B7]/30",
  rejected: "bg-[#450a0a] text-[#fecaca] border-[#f87171]/30",
  cancelled: "bg-[#450a0a] text-[#fecaca] border-[#f87171]/30",
};

export default function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn(STYLES[status], "gap-1.5", className)} data-testid={`order-status-badge-${status}`}>
      {(status === "out_for_delivery" || status === "placed") && (
        <span className="size-1.5 rounded-full bg-current animate-pulse" />
      )}
      {STATUS_LABELS[status]}
    </Badge>
  );
}