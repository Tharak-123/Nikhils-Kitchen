import { useId } from "react";
import { BRAND_LOGO_PRIMARY } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface HiluxSvgVehicleProps {
  width?: number;
  height?: number;
  isUp?: boolean;
  cruising?: boolean;
  showBeams?: boolean;
  spinningWheels?: boolean;
  cargoImageUrl?: string;
  className?: string;
}

/**
 * Shared high-detail crimson Toyota Hilux Double-Cab Mobile Cloud Kitchen SVG.
 * Facing downward by default (+Y forward); rotate parent container to align along any vector.
 */
export default function HiluxSvgVehicle({
  width = 110,
  height = 208,
  isUp = false,
  cruising = false,
  showBeams = true,
  spinningWheels = false,
  cargoImageUrl,
  className,
}: HiluxSvgVehicleProps) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `hiluxBody-${uid}`;
  const beamGradId = `hiluxBeam-${uid}`;
  const tailGradId = `hiluxTail-${uid}`;
  const bedClipId = `hiluxBed-${uid}`;
  const dishClipId = `hiluxDish-${uid}`;

  return (
    <div className={cn("relative flex flex-col items-center", className)}>
      {/* Highway wind lines when cruising fast */}
      {cruising && (
        <div className="pointer-events-none absolute -inset-x-4 inset-y-4 flex justify-between opacity-45">
          <span className="h-14 w-0.5 animate-pulse rounded-full bg-gradient-to-b from-transparent via-amber-300 to-transparent" />
          <span className="mt-10 h-16 w-0.5 animate-pulse rounded-full bg-gradient-to-b from-transparent via-white to-transparent" />
        </div>
      )}

      {/* Trailing kitchen steam & exhaust puffs behind cargo bed */}
      <div className="pointer-events-none -mb-3 flex gap-2 opacity-95">
        <span className="size-3 animate-ping rounded-full bg-white/70 blur-[2px]" />
        <span className="size-4 animate-pulse rounded-full bg-orange-300/65 blur-[3px]" />
        <span className="size-2.5 animate-ping rounded-full bg-zinc-200/60 blur-[2px]" />
      </div>

      <svg
        width={width}
        height={height}
        viewBox="0 0 110 210"
        className="drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)]"
      >
        <defs>
          <linearGradient id={bodyGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="50%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
          <linearGradient id={beamGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={tailGradId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FF2E2E" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FF2E2E" stopOpacity="0" />
          </linearGradient>
          <clipPath id={bedClipId}>
            <rect x="27" y="25" width="56" height="56" rx="10" />
          </clipPath>
          <clipPath id={dishClipId}>
            <circle cx="55" cy="53" r="22" />
          </clipPath>
        </defs>

        {/* Forward headlight beams */}
        {showBeams && (
          <>
            <polygon points="22,182 36,182 44,210 6,210" fill={`url(#${beamGradId})`} />
            <polygon points="74,182 88,182 104,210 66,210" fill={`url(#${beamGradId})`} />
          </>
        )}

        {/* Rear taillight glow flares when driving upward */}
        {isUp && (
          <>
            <polygon points="20,16 32,16 28,0 14,0" fill={`url(#${tailGradId})`} />
            <polygon points="78,16 90,16 96,0 82,0" fill={`url(#${tailGradId})`} />
          </>
        )}

        {/* Four rugged off-road wheels */}
        <g>
          <rect x="8" y="34" width="11" height="28" rx="4" fill="#18181B" />
          <rect x="91" y="34" width="11" height="28" rx="4" fill="#18181B" />
          <rect x="8" y="132" width="11" height="28" rx="4" fill="#18181B" />
          <rect x="91" y="132" width="11" height="28" rx="4" fill="#18181B" />
          {spinningWheels && (
            <>
              <line x1="9" y1="42" x2="18" y2="42" stroke="#52525B" strokeWidth="2" className="animate-pulse" />
              <line x1="92" y1="42" x2="101" y2="42" stroke="#52525B" strokeWidth="2" className="animate-pulse" />
              <line x1="9" y1="146" x2="18" y2="146" stroke="#52525B" strokeWidth="2" className="animate-pulse" />
              <line x1="92" y1="146" x2="101" y2="146" stroke="#52525B" strokeWidth="2" className="animate-pulse" />
            </>
          )}
        </g>

        {/* Side steps & wing mirrors */}
        <rect x="13" y="88" width="6" height="44" rx="2" fill="#27272A" />
        <rect x="91" y="88" width="6" height="44" rx="2" fill="#27272A" />
        <ellipse cx="14" cy="134" rx="5" ry="3.5" fill="#991B1B" stroke="#18181B" strokeWidth="1.5" />
        <ellipse cx="96" cy="134" rx="5" ry="3.5" fill="#991B1B" stroke="#18181B" strokeWidth="1.5" />

        {/* Main crimson Hilux chassis */}
        <rect
          x="17"
          y="14"
          width="76"
          height="168"
          rx="16"
          fill={`url(#${bodyGradId})`}
          stroke="#450A0A"
          strokeWidth="2.5"
        />

        {/* Rear Mobile Kitchen Cargo Bed */}
        <rect
          x="21"
          y="18"
          width="68"
          height="74"
          rx="10"
          fill="#18181B"
          stroke="#F59E0B"
          strokeWidth="1.8"
        />
        <line x1="25" y1="22" x2="25" y2="88" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
        <line x1="85" y1="22" x2="85" y2="88" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />

        {/* Cargo bed emblem OR live dish payload */}
        <rect x="27" y="25" width="56" height="56" rx="10" fill="#9B1C1F" />
        <image
          href={BRAND_LOGO_PRIMARY}
          x="27"
          y="25"
          width="56"
          height="56"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${bedClipId})`}
        />
        {cargoImageUrl && (
          <g>
            <circle cx="55" cy="53" r="24" fill="#09090B" stroke="#FBBF24" strokeWidth="2.5" />
            <image
              href={cargoImageUrl}
              x="33"
              y="31"
              width="44"
              height="44"
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${dishClipId})`}
            />
          </g>
        )}

        {/* Kitchen vent & cab roof */}
        <circle cx="55" cy="85" r="4" fill="#F59E0B" stroke="#27272A" strokeWidth="1.5" />
        <rect x="23" y="96" width="64" height="44" rx="10" fill="#991B1B" stroke="#FCA5A5" strokeWidth="0.9" />
        <line x1="29" y1="102" x2="81" y2="102" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="29" y1="118" x2="81" y2="118" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="28" y="96" width="54" height="7" rx="3" fill="#09090B" />
        <path
          d="M 25 128 Q 55 122 85 128 L 81 143 Q 55 139 29 143 Z"
          fill="#18181B"
          stroke="#38BDF8"
          strokeOpacity="0.4"
          strokeWidth="1"
        />

        {/* Hood, bull-bar, headlights & tail-lights */}
        <path d="M 23 144 Q 55 140 87 144 L 88 175 Q 55 182 22 175 Z" fill="#DC2626" />
        <rect x="42" y="150" width="26" height="10" rx="3" fill="#18181B" />
        <rect x="30" y="176" width="50" height="7" rx="3.5" fill="#18181B" stroke="#D4D4D8" strokeWidth="1" />

        <rect x="22" y="173" width="12" height="6" rx="2.5" fill="#FEF08A" />
        <rect x="76" y="173" width="12" height="6" rx="2.5" fill="#FEF08A" />

        <rect x="20" y="15" width="11" height="5" rx="2" fill={isUp ? "#FF3B30" : "#B91C1C"} />
        <rect x="79" y="15" width="11" height="5" rx="2" fill={isUp ? "#FF3B30" : "#B91C1C"} />
      </svg>
    </div>
  );
}
