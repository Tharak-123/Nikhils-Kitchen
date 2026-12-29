/** Lightweight Web Audio API sound effects engine for Customer App & Kitchen Admin HQ. */

import { useCallback, useEffect, useState } from "react";

const MUTE_KEY = "nk_sound_muted_v1";
const UNLOCK_KEY = "nk_audio_unlocked_v1";

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;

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
      // Master limiter/compressor + boost so phone & laptop speakers hear punchy, distortion-free SFX
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      const gain = audioCtx.createGain();
      gain.gain.value = 1.65;
      gain.connect(comp);
      comp.connect(audioCtx.destination);
      masterBus = gain;
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getDestination(ctx: AudioContext): AudioNode {
  return masterBus ?? ctx.destination;
}

function withAudioContext(fn: (ctx: AudioContext) => void): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().then(() => fn(ctx)).catch(() => {});
  } else {
    fn(ctx);
  }
}

function playTone(
  freq: number,
  durationSec: number,
  delaySec = 0,
  type: OscillatorType = "sine",
  gainPeak = 0.25,
): void {
  withAudioContext((ctx) => {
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
      gain.connect(getDestination(ctx));
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // ignore autoplay blocks prior to user gesture
    }
  });
}

/** Customer: Celebratory chime when order is placed. */
export function playOrderPlacedSound(): void {
  playTone(523.25, 0.16, 0.0, "triangle", 0.26);
  playTone(659.25, 0.18, 0.1, "triangle", 0.26);
  playTone(783.99, 0.22, 0.2, "triangle", 0.28);
  playTone(1046.5, 0.35, 0.32, "sine", 0.26);
}

/** Customer: Warm notification tone when kitchen starts preparing. */
export function playPreparingSound(): void {
  playTone(440, 0.18, 0.0, "sine", 0.22);
  playTone(554.37, 0.26, 0.14, "sine", 0.24);
}

/** Customer: Upbeat alert / scooter whoosh when rider heads out for delivery. */
export function playOutForDeliverySound(): void {
  withAudioContext((ctx) => {
    try {
      const dest = getDestination(ctx);
      const now = ctx.currentTime;
      // Soft scooter/Hilux breeze whoosh
      const dur = 0.55;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(1250, now + 0.45);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(now);
      noise.stop(now + dur + 0.02);
    } catch {
      // ignore
    }
  });
  playTone(587.33, 0.14, 0.05, "triangle", 0.24);
  playTone(783.99, 0.14, 0.16, "triangle", 0.26);
  playTone(1046.5, 0.28, 0.28, "triangle", 0.28);
}

/** Customer: Crisp bell when kitchen marks order READY_TO_DISPATCH. */
export function playCustomerReadyBell(): void {
  playTone(1046.5, 0.18, 0.0, "sine", 0.28);
  playTone(1567.98, 0.34, 0.11, "sine", 0.28);
}

/** Customer: Gentle classic two-tone doorbell ("Ding-Dong!") when REACHED_LOCATION. */
export function playDoorbellChime(): void {
  playTone(659.25, 0.26, 0.0, "sine", 0.3);
  playTone(523.25, 0.48, 0.24, "sine", 0.32);
}

/** Rider: Catchy upbeat alert loop when food is PREPARING ("Food Getting Ready"). */
export function playRiderPreparingLoop(): void {
  playTone(523.25, 0.14, 0.0, "triangle", 0.26);
  playTone(659.25, 0.14, 0.14, "triangle", 0.28);
  playTone(783.99, 0.18, 0.28, "triangle", 0.28);
  playTone(659.25, 0.14, 0.48, "triangle", 0.26);
  playTone(783.99, 0.26, 0.62, "triangle", 0.3);
}

/** Rider: Urgent, cheerful fanfare when order is READY_TO_PICKUP. */
export function playRiderReadyPickupChime(): void {
  playTone(783.99, 0.12, 0.0, "triangle", 0.3);
  playTone(987.77, 0.12, 0.11, "triangle", 0.3);
  playTone(1174.66, 0.14, 0.22, "triangle", 0.32);
  playTone(1567.98, 0.35, 0.34, "sine", 0.34);
}

/** Play customer-facing status chime automatically on stage changes. */
export function playCustomerStatusChime(status: string): void {
  switch (status) {
    case "preparing":
      playPreparingSound();
      break;
    case "ready":
      playCustomerReadyBell();
      break;
    case "out_for_delivery":
      playOutForDeliverySound();
      break;
    case "reached_location":
      playDoorbellChime();
      break;
    case "delivered":
      playDeliveredSound();
      break;
    default:
      playSuccessPopSound();
  }
}

/** Unlock browser audio playback from explicit user gesture (persists across reloads). */
export function unlockAudioEngine(): void {
  try {
    localStorage.setItem(UNLOCK_KEY, "true");
  } catch {
    // ignore
  }
  withAudioContext(() => {});
  playSuccessPopSound();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("nk-audio-unlocked"));
  }
}

export function useAudioUnlocked(): [boolean, () => void] {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(UNLOCK_KEY) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        setUnlocked(localStorage.getItem(UNLOCK_KEY) === "true");
      } catch {
        setUnlocked(true);
      }
    };
    window.addEventListener("nk-audio-unlocked", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("nk-audio-unlocked", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return [unlocked, unlockAudioEngine];
}

/** Customer: Pleasant arrival bell chime when delivered. */
export function playDeliveredSound(): void {
  playTone(880, 0.22, 0.0, "sine", 0.28);
  playTone(1174.66, 0.38, 0.15, "sine", 0.28);
}

/** Customer: Subtle pop when adding dish or applying coupon. */
export function playSuccessPopSound(): void {
  playTone(660, 0.09, 0.0, "sine", 0.16);
  playTone(880, 0.12, 0.06, "sine", 0.18);
}

/** Admin: Loud unmistakable repeating kitchen bell for new incoming orders. */
export function playAdminNewOrderBell(): void {
  playTone(1046.5, 0.18, 0.0, "square", 0.26);
  playTone(1318.5, 0.22, 0.14, "square", 0.26);
  playTone(1046.5, 0.18, 0.36, "square", 0.26);
  playTone(1318.5, 0.28, 0.5, "square", 0.28);
}

/** Admin: Distinct alert chime for rider assigned / reached location. */
export function playAdminRiderAlert(): void {
  playTone(783.99, 0.15, 0.0, "triangle", 0.28);
  playTone(1046.5, 0.25, 0.14, "triangle", 0.28);
}

/** Admin: Crisp payment confirmation / status tone. */
export function playAdminConfirmBeep(): void {
  playTone(698.46, 0.12, 0.0, "sine", 0.24);
  playTone(932.33, 0.22, 0.11, "sine", 0.24);
}

/** Full-bodied Hilux Mobile Kitchen car soundscape: loud twin car horn, 2-gear diesel rev, road breeze & arrival chime. */
export function playHiluxDriveSound(direction: "down" | "up", durationSec = 4.2): void {
  withAudioContext((ctx) => {
    try {
      const dest = getDestination(ctx);
      const now = ctx.currentTime;
      const total = Math.max(2.0, durationSec);

      // 1. Punchy dual-oscillator pickup engine rumble (130–320 Hz clear across laptop & mobile speakers)
      const engA = ctx.createOscillator();
      const engB = ctx.createOscillator();
      const engFilter = ctx.createBiquadFilter();
      const engGain = ctx.createGain();

      engA.type = "sawtooth";
      engB.type = "square";

      const baseHz = direction === "down" ? 132 : 142;
      engA.frequency.setValueAtTime(baseHz, now);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 1.9, now + total * 0.26);
      engA.frequency.setValueAtTime(baseHz * 1.4, now + total * 0.28);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 2.15, now + total * 0.58);
      engA.frequency.linearRampToValueAtTime(baseHz * 1.8, now + total * 0.8);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 0.85, now + total);

      engB.frequency.setValueAtTime(baseHz * 0.5, now);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 0.95, now + total * 0.26);
      engB.frequency.setValueAtTime(baseHz * 0.7, now + total * 0.28);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 1.08, now + total * 0.58);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 0.45, now + total);

      engFilter.type = "lowpass";
      engFilter.Q.value = 3.5;
      engFilter.frequency.setValueAtTime(650, now);
      engFilter.frequency.linearRampToValueAtTime(1450, now + total * 0.26);
      engFilter.frequency.linearRampToValueAtTime(980, now + total * 0.3);
      engFilter.frequency.linearRampToValueAtTime(1600, now + total * 0.58);
      engFilter.frequency.linearRampToValueAtTime(480, now + total);

      engGain.gain.setValueAtTime(0.001, now);
      engGain.gain.linearRampToValueAtTime(0.42, now + 0.12);
      engGain.gain.setValueAtTime(0.38, now + total * 0.78);
      engGain.gain.exponentialRampToValueAtTime(0.0001, now + total);

      engA.connect(engFilter);
      engB.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(dest);

      engA.start(now);
      engB.start(now);
      engA.stop(now + total + 0.05);
      engB.stop(now + total + 0.05);

      // 2. Road breeze / tire whoosh synced to speed peak
      const bufferLen = Math.floor(ctx.sampleRate * total);
      const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferLen; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = "bandpass";
      roadFilter.Q.value = 1.2;
      roadFilter.frequency.setValueAtTime(420, now);
      roadFilter.frequency.linearRampToValueAtTime(1100, now + total * 0.45);
      roadFilter.frequency.linearRampToValueAtTime(340, now + total);

      const roadGain = ctx.createGain();
      roadGain.gain.setValueAtTime(0.0001, now);
      roadGain.gain.linearRampToValueAtTime(0.22, now + total * 0.45);
      roadGain.gain.exponentialRampToValueAtTime(0.0001, now + total);

      noise.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(dest);
      noise.start(now);
      noise.stop(now + total + 0.05);

      // 3. Playful dual-tone pickup car horn ("Beep-Beep!") on departure
      const playHornBlast = (delay: number, dur: number) => {
        for (const f of [392.0, 493.88]) {
          const hOsc = ctx.createOscillator();
          const hFilter = ctx.createBiquadFilter();
          const hGain = ctx.createGain();
          hOsc.type = "sawtooth";
          hOsc.frequency.setValueAtTime(direction === "up" ? f * 1.06 : f, now + delay);
          hFilter.type = "lowpass";
          hFilter.frequency.setValueAtTime(2200, now + delay);
          hGain.gain.setValueAtTime(0.0001, now + delay);
          hGain.gain.linearRampToValueAtTime(0.32, now + delay + 0.015);
          hGain.gain.setValueAtTime(0.3, now + delay + dur - 0.02);
          hGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          hOsc.connect(hFilter);
          hFilter.connect(hGain);
          hGain.connect(dest);
          hOsc.start(now + delay);
          hOsc.stop(now + delay + dur + 0.02);
        }
      };

      playHornBlast(0.05, 0.12);
      playHornBlast(0.22, 0.17);

      // 4. Crisp arrival chime right as the Hilux parks
      const parkDelay = Math.max(0.5, total - 0.28);
      playTone(783.99, 0.16, parkDelay, "triangle", 0.28);
      playTone(1046.5, 0.28, parkDelay + 0.11, "sine", 0.3);
    } catch {
      // ignore Web Audio block prior to user gesture
    }
  });
}

/** Add to Cart (~2.1s): Loud punchy Hilux engine zoom + horn + pleasant "order loaded" chime at drop-off. */
export function playHiluxCartAddSound(durationSec = 2.1): void {
  withAudioContext((ctx) => {
    try {
      const dest = getDestination(ctx);
      const now = ctx.currentTime;
      const total = Math.max(1.2, durationSec);

      // Tiny friendly launch "beep!"
      for (const f of [440, 554.37]) {
        const hOsc = ctx.createOscillator();
        const hGain = ctx.createGain();
        hOsc.type = "triangle";
        hOsc.frequency.setValueAtTime(f, now + 0.02);
        hGain.gain.setValueAtTime(0.001, now + 0.02);
        hGain.gain.linearRampToValueAtTime(0.24, now + 0.035);
        hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        hOsc.connect(hGain);
        hGain.connect(dest);
        hOsc.start(now + 0.02);
        hOsc.stop(now + 0.16);
      }

      // Rich engine rev carrying dish to cart
      const engA = ctx.createOscillator();
      const engB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      engA.type = "sawtooth";
      engB.type = "triangle";

      engA.frequency.setValueAtTime(140, now);
      engA.frequency.exponentialRampToValueAtTime(295, now + total * 0.45);
      engA.frequency.exponentialRampToValueAtTime(155, now + total * 0.85);

      engB.frequency.setValueAtTime(210, now);
      engB.frequency.exponentialRampToValueAtTime(440, now + total * 0.45);
      engB.frequency.exponentialRampToValueAtTime(230, now + total * 0.85);

      filter.type = "lowpass";
      filter.Q.value = 3.0;
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.linearRampToValueAtTime(1650, now + total * 0.45);
      filter.frequency.linearRampToValueAtTime(520, now + total * 0.88);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.4, now + 0.08);
      gain.gain.setValueAtTime(0.36, now + total * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + total * 0.9);

      engA.connect(filter);
      engB.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      engA.start(now);
      engB.start(now);
      engA.stop(now + total * 0.92);
      engB.stop(now + total * 0.92);

      // Crisp drop-off chime as item enters cart
      const chimeAt = total * 0.78;
      playTone(659.25, 0.14, chimeAt, "triangle", 0.34);
      playTone(987.77, 0.24, chimeAt + 0.1, "sine", 0.38);
    } catch {
      // ignore
    }
  });
}

/** Delete from Cart (~1.45s): Dramatic pre-blast engine rumble + loud comic turbo-boom explosion sound. */
export function playHiluxBlastSound(): void {
  withAudioContext((ctx) => {
    try {
      const dest = getDestination(ctx);
      const now = ctx.currentTime;
      const boomAt = now + 0.38;

      // 1. Rising pre-blast engine rumble anticipation (0.0s -> 0.38s)
      const preOsc = ctx.createOscillator();
      const preFilter = ctx.createBiquadFilter();
      const preGain = ctx.createGain();
      preOsc.type = "sawtooth";
      preOsc.frequency.setValueAtTime(135, now);
      preOsc.frequency.exponentialRampToValueAtTime(280, boomAt);
      preFilter.type = "lowpass";
      preFilter.frequency.setValueAtTime(900, now);
      preGain.gain.setValueAtTime(0.001, now);
      preGain.gain.linearRampToValueAtTime(0.32, now + 0.12);
      preGain.gain.exponentialRampToValueAtTime(0.001, boomAt);
      preOsc.connect(preFilter);
      preFilter.connect(preGain);
      preGain.connect(dest);
      preOsc.start(now);
      preOsc.stop(boomAt + 0.02);

      // 2. Loud punchy comic boom thump (starts at 0.38s)
      const subOsc = ctx.createOscillator();
      const midOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      midOsc.type = "sawtooth";
      subOsc.frequency.setValueAtTime(260, boomAt);
      subOsc.frequency.exponentialRampToValueAtTime(48, boomAt + 0.55);
      midOsc.frequency.setValueAtTime(180, boomAt);
      midOsc.frequency.exponentialRampToValueAtTime(55, boomAt + 0.45);
      subGain.gain.setValueAtTime(0.75, boomAt);
      subGain.gain.exponentialRampToValueAtTime(0.0001, boomAt + 0.65);
      subOsc.connect(subGain);
      midOsc.connect(subGain);
      subGain.connect(dest);
      subOsc.start(boomAt);
      midOsc.start(boomAt);
      subOsc.stop(boomAt + 0.68);
      midOsc.stop(boomAt + 0.68);

      // 3. Full filtered explosion noise + crackling debris tail (0.38s -> 1.35s)
      const dur = 0.96;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const nf = ctx.createBiquadFilter();
      nf.type = "lowpass";
      nf.Q.value = 1.6;
      nf.frequency.setValueAtTime(2800, boomAt);
      nf.frequency.exponentialRampToValueAtTime(240, boomAt + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.62, boomAt);
      ng.gain.exponentialRampToValueAtTime(0.0001, boomAt + dur);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(dest);
      noise.start(boomAt);
      noise.stop(boomAt + dur + 0.02);
    } catch {
      // ignore
    }
  });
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
        withAudioContext(() => {});
        playSuccessPopSound();
      }
      return next;
    });
  }, []);

  return [muted, toggle];
}
