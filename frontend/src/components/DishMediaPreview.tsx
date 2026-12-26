import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export const FALLBACK_DISH_IMG =
  "/dishes/non-veg-biryani-chicken-dum-biryani.jpg";

interface DishMediaPreviewProps {
  name: string;
  imageUrl?: string;
  videoUrl?: string;
  isAvailable?: boolean;
  className?: string;
  imgClassName?: string;
  showLiveBadge?: boolean;
}

/**
 * Displays the dish's verified poster image immediately and plays its 2-second
 * seamlessly looping MP4 preview via IntersectionObserver only while visible on screen.
 */
export default function DishMediaPreview({
  name,
  imageUrl,
  videoUrl,
  isAvailable = true,
  className,
  imgClassName,
  showLiveBadge = false,
}: DishMediaPreviewProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [imgSrc, setImgSrc] = useState(imageUrl || FALLBACK_DISH_IMG);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [inView, setInView] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setImgSrc(imageUrl || FALLBACK_DISH_IMG);
    setVideoReady(false);
    setVideoError(false);
  }, [imageUrl, videoUrl]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.15, rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !videoUrl || videoError) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !isAvailable) {
      vid.pause();
      return;
    }
    if (inView) {
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          // Autoplay blocked by browser power-saver; poster remains visible.
        });
      }
    } else {
      vid.pause();
    }
  }, [inView, videoUrl, videoError, isAvailable]);

  return (
    <div ref={wrapRef} className={cn("relative size-full overflow-hidden bg-muted", className)}>
      {!imgLoaded && <div className="absolute inset-0 animate-pulse bg-secondary" />}
      <img
        src={imgSrc}
        alt={name}
        loading="lazy"
        decoding="async"
        onLoad={() => setImgLoaded(true)}
        onError={() => {
          if (imgSrc !== FALLBACK_DISH_IMG) setImgSrc(FALLBACK_DISH_IMG);
          setImgLoaded(true);
        }}
        className={cn(
          "size-full object-cover transition-transform duration-500 will-change-transform",
          !imgLoaded && "opacity-0",
          imgLoaded && "opacity-100",
          !isAvailable && "grayscale",
          imgClassName,
        )}
      />

      {videoUrl && inView && !videoError && isAvailable && (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={imgSrc}
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          aria-hidden="true"
          onLoadedData={() => setVideoReady(true)}
          onError={() => setVideoError(true)}
          className={cn(
            "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-500 will-change-[opacity,transform]",
            videoReady ? "opacity-100" : "opacity-0",
            imgClassName,
          )}
        />
      )}

      {showLiveBadge && videoUrl && videoReady && isAvailable && (
        <span className="pointer-events-none absolute bottom-2.5 left-3 z-10 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-[18px]">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          2s Live
        </span>
      )}
    </div>
  );
}
