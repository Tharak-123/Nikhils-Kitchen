/** Lightweight Web Audio API sound effects engine for Customer App & Kitchen Admin HQ. */

import { useCallback, useEffect, useState } from "react";

const MUTE_KEY = "nk_sound_muted_v1";

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (readMuted()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  delaySec = 0,
  type: OscillatorType = "sine",
  gainPeak = 0.14,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // ignore autoplay blocks prior to user gesture
  }
}

/** Customer: Celebratory chime when order is placed. */
export function playOrderPlacedSound(): void {
  playTone(523.25, 0.16, 0.0, "triangle", 0.16);
  playTone(659.25, 0.18, 0.1, "triangle", 0.16);
  playTone(783.99, 0.22, 0.2, "triangle", 0.18);
  playTone(1046.5, 0.35, 0.32, "sine", 0.16);
}

/** Customer: Warm notification tone when kitchen starts preparing. */
export function playPreparingSound(): void {
  playTone(440, 0.18, 0.0, "sine", 0.13);
  playTone(554.37, 0.26, 0.14, "sine", 0.14);
}

/** Customer: Upbeat alert when rider heads out for delivery. */
export function playOutForDeliverySound(): void {
  playTone(587.33, 0.14, 0.0, "triangle", 0.15);
  playTone(783.99, 0.14, 0.12, "triangle", 0.16);
  playTone(987.77, 0.28, 0.24, "triangle", 0.18);
}

/** Customer: Pleasant arrival bell chime when delivered. */
export function playDeliveredSound(): void {
  playTone(880, 0.22, 0.0, "sine", 0.18);
  playTone(1174.66, 0.38, 0.15, "sine", 0.18);
}

/** Customer: Subtle pop when adding dish or applying coupon. */
export function playSuccessPopSound(): void {
  playTone(660, 0.09, 0.0, "sine", 0.09);
  playTone(880, 0.12, 0.06, "sine", 0.1);
}

/** Admin: Loud unmistakable repeating kitchen bell for new incoming orders. */
export function playAdminNewOrderBell(): void {
  playTone(1046.5, 0.18, 0.0, "square", 0.16);
  playTone(1318.5, 0.22, 0.14, "square", 0.16);
  playTone(1046.5, 0.18, 0.36, "square", 0.16);
  playTone(1318.5, 0.28, 0.5, "square", 0.18);
}

/** Admin: Distinct alert chime for rider assigned / reached location. */
export function playAdminRiderAlert(): void {
  playTone(783.99, 0.15, 0.0, "triangle", 0.18);
  playTone(1046.5, 0.25, 0.14, "triangle", 0.18);
}

/** Admin: Crisp payment confirmation / status tone. */
export function playAdminConfirmBeep(): void {
  playTone(698.46, 0.12, 0.0, "sine", 0.15);
  playTone(932.33, 0.22, 0.11, "sine", 0.15);
}

/** Playful Hilux Mobile Kitchen engine rev + tiny twin kitchen horn chime (respects mute setting). */
export function playHiluxDriveSound(direction: "down" | "up"): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Soft low-passed engine rumble sweeping up smoothly
    const engOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const engGain = ctx.createGain();

    engOsc.type = "sawtooth";
    engOsc.frequency.setValueAtTime(direction === "down" ? 68 : 76, now);
    engOsc.frequency.exponentialRampToValueAtTime(142, now + 0.42);
    engOsc.frequency.exponentialRampToValueAtTime(92, now + 1.15);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.linearRampToValueAtTime(420, now + 0.45);
    filter.frequency.linearRampToValueAtTime(200, now + 1.15);

    engGain.gain.setValueAtTime(0.0001, now);
    engGain.gain.exponentialRampToValueAtTime(0.09, now + 0.12);
    engGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);

    engOsc.connect(filter);
    filter.connect(engGain);
    engGain.connect(ctx.destination);
    engOsc.start(now);
    engOsc.stop(now + 1.28);

    // Friendly twin horn / kitchen bell beep-beep
    playTone(direction === "down" ? 587.33 : 659.25, 0.09, 0.06, "triangle", 0.12);
    playTone(direction === "down" ? 783.99 : 880.0, 0.12, 0.18, "triangle", 0.13);
  } catch {
    // ignore Web Audio block prior to user gesture
  }
}

export function useSoundMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState<boolean>(readMuted);

  useEffect(() => {
    const onStorage = () => setMuted(readMuted());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_KEY, String(next));
      } catch {
        // ignore
      }
      if (!next) {
        // Unlock AudioContext on user gesture
        getAudioContext();
        playSuccessPopSound();
      }
      return next;
    });
  }, []);

  return [muted, toggle];
}
