/** Subtle mobile haptic feedback helpers (safe no-op on unsupported browsers). */

export function hapticTap(ms = 10): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore blocked vibration
    }
  }
}

export function hapticSuccess(): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([10, 28, 16]);
    } catch {
      // ignore
    }
  }
}

export function hapticHeavy(): void {
  hapticTap(20);
}
