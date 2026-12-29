/**
 * Procedural Web Audio API sound effects engine for Nikhil's Cloud Kitchen portal intros.
 * Zero external MP3 dependencies; respects global Mute/Unmute (`nk_sound_muted_v1`)
 * and keeps peak gain subtle (0.15–0.25) with smooth envelopes.
 */

export type IntroSoundVariant = "wood-fire" | "kitchen" | "scooter";

const MUTE_KEY = "nk_sound_muted_v1";

let sharedCtx: AudioContext | null = null;
let unlockBound = false;

function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

function getIntroAudioCtx(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

/** Binds a one-time passive listener so any first tap/click unlocks AudioContext on mobile iOS/Android. */
export function initAudioUnlockOnFirstTap(): void {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const handler = () => {
    const ctx = getIntroAudioCtx();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
  };
  window.addEventListener("pointerdown", handler, { passive: true });
  window.addEventListener("keydown", handler, { passive: true });
}

function withCtx(fn: (ctx: AudioContext) => void): void {
  const ctx = getIntroAudioCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().then(() => fn(ctx)).catch(() => {});
  } else {
    fn(ctx);
  }
}

/** Generates subtle crackling wood-fire embers + pink-noise aromatic steam whoosh for /menu intro. */
function playWoodFireIntro(ctx: AudioContext): void {
  const now = ctx.currentTime;

  // 1. Subtle crackling ember micro-bursts across 0.0s -> 1.15s (peak gain ~0.18)
  const crackleOffsets = [0.05, 0.16, 0.24, 0.37, 0.49, 0.58, 0.72, 0.88, 1.02];
  for (const off of crackleOffsets) {
    const dur = 0.032;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.8;
    bp.frequency.setValueAtTime(900 + Math.random() * 1400, now + off);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + off);
    g.gain.linearRampToValueAtTime(0.18, now + off + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now + off);
    src.stop(now + off + dur + 0.01);
  }

  // 2. Soft filtered pink-noise steam whoosh as Handi lid lifts (0.65s -> 2.05s, peak ~0.16)
  const steamDur = 1.4;
  const len = Math.floor(ctx.sampleRate * steamDur);
  const pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = pinkBuf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    ch[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
  }
  const steam = ctx.createBufferSource();
  steam.buffer = pinkBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(340, now + 0.65);
  filter.frequency.exponentialRampToValueAtTime(1250, now + 1.35);
  filter.frequency.exponentialRampToValueAtTime(520, now + 2.05);

  const steamGain = ctx.createGain();
  steamGain.gain.setValueAtTime(0.0001, now + 0.65);
  steamGain.gain.linearRampToValueAtTime(0.17, now + 1.05);
  steamGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.05);

  steam.connect(filter);
  filter.connect(steamGain);
  steamGain.connect(ctx.destination);
  steam.start(now + 0.65);
  steam.stop(now + 2.08);
}

/** Low-pass sweep gas burner ignition whoosh followed by crisp dual-tone service bell for /admin & /kitchen. */
function playKitchenIntro(ctx: AudioContext): void {
  const now = ctx.currentTime;

  // 1. Burner ignition whoosh (0.12s -> 0.85s, peak ~0.2)
  const whooshDur = 0.72;
  const len = Math.floor(ctx.sampleRate * whooshDur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 2.4;
  lp.frequency.setValueAtTime(160, now + 0.12);
  lp.frequency.exponentialRampToValueAtTime(1400, now + 0.34);
  lp.frequency.exponentialRampToValueAtTime(360, now + 0.84);

  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.0001, now + 0.12);
  wg.gain.linearRampToValueAtTime(0.2, now + 0.28);
  wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.84);

  src.connect(lp);
  lp.connect(wg);
  wg.connect(ctx.destination);
  src.start(now + 0.12);
  src.stop(now + 0.86);

  // 2. Crisp dual-tone brass service bell ding as ticket prints (1.18s -> 1.95s, peak ~0.22)
  for (const [freq, delay, gain] of [
    [987.77, 1.18, 0.21],
    [1318.51, 1.29, 0.22],
  ] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + delay);
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(gain, now + delay + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.55);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 0.58);
  }
}

/** Rising filtered scooter hum + stereo-panned Doppler whoosh (L -> R) + soft brake click for /delivery. */
function playScooterIntro(ctx: AudioContext): void {
  const now = ctx.currentTime;

  // Stereo panner L (-0.9) -> R (+0.9)
  const panner =
    typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(-0.9, now + 0.08);
    panner.pan.linearRampToValueAtTime(0.9, now + 1.65);
    panner.connect(ctx.destination);
  }
  const dest: AudioNode = panner ?? ctx.destination;

  // 1. Scooter engine hum (0.08s -> 1.75s, peak ~0.18)
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const g = ctx.createGain();
  oscA.type = "sawtooth";
  oscB.type = "triangle";

  oscA.frequency.setValueAtTime(92, now + 0.08);
  oscA.frequency.exponentialRampToValueAtTime(225, now + 0.95);
  oscA.frequency.exponentialRampToValueAtTime(118, now + 1.75);

  oscB.frequency.setValueAtTime(138, now + 0.08);
  oscB.frequency.exponentialRampToValueAtTime(338, now + 0.95);
  oscB.frequency.exponentialRampToValueAtTime(176, now + 1.75);

  filt.type = "lowpass";
  filt.Q.value = 2.6;
  filt.frequency.setValueAtTime(380, now + 0.08);
  filt.frequency.linearRampToValueAtTime(1180, now + 0.95);
  filt.frequency.linearRampToValueAtTime(320, now + 1.75);

  g.gain.setValueAtTime(0.0001, now + 0.08);
  g.gain.linearRampToValueAtTime(0.18, now + 0.35);
  g.gain.setValueAtTime(0.16, now + 1.25);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.78);

  oscA.connect(filt);
  oscB.connect(filt);
  filt.connect(g);
  g.connect(dest);
  oscA.start(now + 0.08);
  oscB.start(now + 0.08);
  oscA.stop(now + 1.8);
  oscB.stop(now + 1.8);

  // 2. Doppler whoosh swept L -> R (peak ~0.16)
  const wDur = 1.45;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * wDur), ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.5;
  bp.frequency.setValueAtTime(280, now + 0.15);
  bp.frequency.exponentialRampToValueAtTime(1350, now + 0.85);
  bp.frequency.exponentialRampToValueAtTime(300, now + 1.6);

  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, now + 0.15);
  ng.gain.linearRampToValueAtTime(0.16, now + 0.85);
  ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

  noise.connect(bp);
  bp.connect(ng);
  ng.connect(dest);
  noise.start(now + 0.15);
  noise.stop(now + 1.62);

  // 3. Soft brake click right as scooter halts (1.78s, peak ~0.18)
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = "sine";
  clickOsc.frequency.setValueAtTime(420, now + 1.78);
  clickOsc.frequency.exponentialRampToValueAtTime(140, now + 1.85);
  clickGain.gain.setValueAtTime(0.001, now + 1.78);
  clickGain.gain.linearRampToValueAtTime(0.19, now + 1.79);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.87);
  clickOsc.connect(clickGain);
  clickGain.connect(ctx.destination);
  clickOsc.start(now + 1.78);
  clickOsc.stop(now + 1.88);
}

/** Play procedural portal entry audio if sound is unmuted. */
export function playPortalIntroAudio(variant: IntroSoundVariant): void {
  withCtx((ctx) => {
    try {
      if (variant === "wood-fire") playWoodFireIntro(ctx);
      else if (variant === "kitchen") playKitchenIntro(ctx);
      else playScooterIntro(ctx);
    } catch {
      // ignore Web Audio blocks prior to gesture
    }
  });
}
