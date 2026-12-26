import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ShoppingBag } from "lucide-react";
import NavigationHeader from "@/components/NavigationHeader";
import OrderCard from "@/components/OrderCard";
import RewardsSection from "@/components/RewardsSection";
import { useAppAuth } from "@/components/auth/ClerkAuthProvider";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { Order } from "@/lib/types";

export default function Orders() {
  const { isLoaded, isSignedIn } = useAppAuth();
  const { data: orders, isPending, isError } = useQuery({
    queryKey: ["orders"],
    queryFn: () => apiGet<Order[]>("/orders"),
    enabled: isLoaded && isSignedIn,
    refetchInterval: 5000,
  });

  if (!isLoaded) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;

  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Order history</p>
            <h1 className="font-heading text-3xl font-black tracking-tight text-foreground sm:text-4xl">My orders</h1>
          </div>
          <Link to="/menu">
            <Button variant="outline" className="rounded-full">
              Order more
            </Button>
          </Link>
        </div>

        {isPending ? (
          <div className="mt-8 space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : isError ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
            Could not load your orders right now — try refreshing in a moment.
          </div>
        ) : (orders ?? []).length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-12 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" />
            <p className="text-lg font-medium text-foreground">No orders yet</p>
            <p className="text-sm text-muted-foreground">Browse the charcoal menu to place your first order.</p>
            <Link to="/menu" className="mt-2">
              <Button className="rounded-full">Browse menu</Button>
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-5">
            {(orders ?? []).map((order) => (
              <div key={order.id} className="space-y-2">
                <OrderCard order={order} />
                <div className="flex justify-end">
                  <Link
                    to={`/orders/${order.id}`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    View live tracking &amp; receipt →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-12">
          <RewardsSection compact />
        </div>
      </main>
    </div>
  );
}
