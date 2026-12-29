import { useEffect, useState } from "react";
import type { OrderStatus } from "./types";

const SYNC_KEY = "nk_delivery_sim_sync_v1";

export interface SimulatedDeliveryState {
  status?: OrderStatus;
  issueNote?: string | null;
  issueAt?: number;
  updatedAt: number;
  partnerName?: string;
}

export function readDeliverySync(): SimulatedDeliveryState | null {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    return raw ? (JSON.parse(raw) as SimulatedDeliveryState) : null;
  } catch {
    return null;
  }
}

export function publishDeliverySync(patch: Partial<SimulatedDeliveryState>): void {
  const prev = readDeliverySync() ?? { updatedAt: 0 };
  const next: SimulatedDeliveryState = {
    ...prev,
    ...patch,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(next));
  } catch {
    // ignore private browsing quotas
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nk-delivery-sync", { detail: next }));
  }
}

export function clearDeliverySync(): void {
  try {
    localStorage.removeItem(SYNC_KEY);
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nk-delivery-sync", { detail: null }));
  }
}

export function useDeliverySync(): SimulatedDeliveryState | null {
  const [state, setState] = useState<SimulatedDeliveryState | null>(readDeliverySync);

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<SimulatedDeliveryState | null>).detail;
      setState(detail ?? null);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SYNC_KEY) setState(readDeliverySync());
    };
    window.addEventListener("nk-delivery-sync", onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("nk-delivery-sync", onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return state;
}
