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
  return audioCtx;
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
  gainPeak = 0.14,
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
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // ignore autoplay blocks prior to user gesture
    }
  });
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

/** Full-bodied Hilux Mobile Kitchen car soundscape: twin car horn, 2-gear diesel rev, road breeze & arrival chime. */
export function playHiluxDriveSound(direction: "down" | "up", durationSec = 4.2): void {
  withAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const total = Math.max(2.0, durationSec);

      // 1. Dual-oscillator pickup engine rumble (audible harmonics 112–250 Hz for phone & laptop speakers)
      const engA = ctx.createOscillator();
      const engB = ctx.createOscillator();
      const engFilter = ctx.createBiquadFilter();
      const engGain = ctx.createGain();

      engA.type = "sawtooth";
      engB.type = "triangle";

      const baseHz = direction === "down" ? 112 : 120;
      engA.frequency.setValueAtTime(baseHz, now);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 1.85, now + total * 0.26);
      engA.frequency.setValueAtTime(baseHz * 1.35, now + total * 0.28);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 2.05, now + total * 0.58);
      engA.frequency.linearRampToValueAtTime(baseHz * 1.75, now + total * 0.8);
      engA.frequency.exponentialRampToValueAtTime(baseHz * 0.85, now + total);

      engB.frequency.setValueAtTime(baseHz * 1.5, now);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 2.75, now + total * 0.26);
      engB.frequency.setValueAtTime(baseHz * 2.0, now + total * 0.28);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 3.0, now + total * 0.58);
      engB.frequency.exponentialRampToValueAtTime(baseHz * 1.25, now + total);

      engFilter.type = "lowpass";
      engFilter.Q.value = 3.2;
      engFilter.frequency.setValueAtTime(420, now);
      engFilter.frequency.linearRampToValueAtTime(980, now + total * 0.26);
      engFilter.frequency.linearRampToValueAtTime(680, now + total * 0.3);
      engFilter.frequency.linearRampToValueAtTime(1080, now + total * 0.58);
      engFilter.frequency.linearRampToValueAtTime(360, now + total);

      engGain.gain.setValueAtTime(0.001, now);
      engGain.gain.linearRampToValueAtTime(0.18, now + 0.14);
      engGain.gain.setValueAtTime(0.16, now + total * 0.78);
      engGain.gain.exponentialRampToValueAtTime(0.0001, now + total);

      engA.connect(engFilter);
      engB.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(ctx.destination);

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
      roadFilter.Q.value = 1.4;
      roadFilter.frequency.setValueAtTime(320, now);
      roadFilter.frequency.linearRampToValueAtTime(860, now + total * 0.45);
      roadFilter.frequency.linearRampToValueAtTime(280, now + total);

      const roadGain = ctx.createGain();
      roadGain.gain.setValueAtTime(0.0001, now);
      roadGain.gain.linearRampToValueAtTime(0.085, now + total * 0.45);
      roadGain.gain.exponentialRampToValueAtTime(0.0001, now + total);

      noise.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(ctx.destination);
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
          hFilter.frequency.setValueAtTime(1600, now + delay);
          hGain.gain.setValueAtTime(0.0001, now + delay);
          hGain.gain.linearRampToValueAtTime(0.13, now + delay + 0.015);
          hGain.gain.setValueAtTime(0.12, now + delay + dur - 0.02);
          hGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          hOsc.connect(hFilter);
          hFilter.connect(hGain);
          hGain.connect(ctx.destination);
          hOsc.start(now + delay);
          hOsc.stop(now + delay + dur + 0.02);
        }
      };

      playHornBlast(0.05, 0.11);
      playHornBlast(0.21, 0.15);

      // 4. Soft arrival chime right as the Hilux parks
      const parkDelay = Math.max(0.5, total - 0.28);
      playTone(783.99, 0.16, parkDelay, "triangle", 0.14);
      playTone(1046.5, 0.26, parkDelay + 0.11, "sine", 0.15);
    } catch {
      // ignore Web Audio block prior to user gesture
    }
  });
}

/** Add to Cart: Punchy Hilux zoom + pleasant "order loaded" drop-off chime. */
export function playHiluxCartAddSound(): void {
  withAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const eng = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      eng.type = "sawtooth";
      eng.frequency.setValueAtTime(118, now);
      eng.frequency.exponentialRampToValueAtTime(245, now + 0.36);
      eng.frequency.exponentialRampToValueAtTime(140, now + 0.68);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.linearRampToValueAtTime(950, now + 0.36);
      filter.frequency.linearRampToValueAtTime(340, now + 0.68);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      eng.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      eng.start(now);
      eng.stop(now + 0.75);

      // Order loaded chime on drop-off
      playTone(659.25, 0.1, 0.56, "triangle", 0.14);
      playTone(987.77, 0.18, 0.64, "sine", 0.15);
    } catch {
      // ignore
    }
  });
}

/** Delete from Cart: Brief pre-blast rumble + stylized comic turbo-boom explosion sound. */
export function playHiluxBlastSound(): void {
  withAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const boomAt = now + 0.11;

      // Short rumble anticipation
      const preOsc = ctx.createOscillator();
      const preGain = ctx.createGain();
      preOsc.type = "sawtooth";
      preOsc.frequency.setValueAtTime(125, now);
      preOsc.frequency.exponentialRampToValueAtTime(185, boomAt);
      preGain.gain.setValueAtTime(0.001, now);
      preGain.gain.linearRampToValueAtTime(0.1, now + 0.05);
      preGain.gain.exponentialRampToValueAtTime(0.0001, boomAt);
      preOsc.connect(preGain);
      preGain.connect(ctx.destination);
      preOsc.start(now);
      preOsc.stop(boomAt + 0.02);

      // Punchy sub-drop thump
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(190, boomAt);
      subOsc.frequency.exponentialRampToValueAtTime(42, boomAt + 0.32);
      subGain.gain.setValueAtTime(0.28, boomAt);
      subGain.gain.exponentialRampToValueAtTime(0.0001, boomAt + 0.36);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(boomAt);
      subOsc.stop(boomAt + 0.38);

      // Crisp filtered noise blast
      const dur = 0.42;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.13));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const nf = ctx.createBiquadFilter();
      nf.type = "lowpass";
      nf.frequency.setValueAtTime(1600, boomAt);
      nf.frequency.exponentialRampToValueAtTime(220, boomAt + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.22, boomAt);
      ng.gain.exponentialRampToValueAtTime(0.0001, boomAt + dur);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(ctx.destination);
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
        // Unlock AudioContext on user gesture
        withAudioContext(() => {});
        playSuccessPopSound();
      }
      return next;
    });
  }, []);

  return [muted, toggle];
}
