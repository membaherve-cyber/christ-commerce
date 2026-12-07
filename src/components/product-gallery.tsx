"use client";

import { ZoomLens } from "@/components/zoom-lens";
import { useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { cn } from "@/lib/format";

/** Swipeable gallery with scroll-snap (works without JavaScript for swiping). */
export function ProductGallery({ images, name, previous, next }: { images: Array<{ url: string; alt: string }>; name: string; previous: string; next: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  if (!images.length) return <div className="aspect-[4/5] bg-sand" aria-hidden="true" />;

  const go = (index: number) => {
    const node = track.current;
    if (!node) return;
    const target = Math.max(0, Math.min(images.length - 1, index));
    node.scrollTo({ left: target * node.clientWidth, behavior: "smooth" });
    setActive(target);
  };

  return (
    <div className="relative">
      <div
        ref={track}
        onScroll={() => {
          const node = track.current;
          if (node && node.clientWidth) setActive(Math.round(node.scrollLeft / node.clientWidth));
        }}
        className="no-scrollbar flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto bg-sand"
      >
        {images.map((image, index) => (
          <div key={image.url + index} className="relative h-full w-full shrink-0 snap-center">
            <ZoomLens
              src={image.url}
              alt={image.alt || name}
              sizes="(min-width: 1024px) 50vw, 100vw"
              eager={index === 0}
              className="absolute inset-0"
            />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <>
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label={previous} className="icon-btn absolute left-3 top-1/2 hidden -translate-y-1/2 bg-white/90 hover:bg-white disabled:opacity-0 lg:inline-flex">
            <ChevronLeftIcon />
          </button>
          <button type="button" onClick={() => go(active + 1)} disabled={active === images.length - 1} aria-label={next} className="icon-btn absolute right-3 top-1/2 hidden -translate-y-1/2 bg-white/90 hover:bg-white disabled:opacity-0 lg:inline-flex">
            <ChevronRightIcon />
          </button>
          <div className="mt-3 flex justify-center gap-2" aria-hidden="true">
            {images.map((_, index) => (
              <span key={index} className={cn("h-1.5 w-1.5 rounded-full", index === active ? "bg-ink" : "bg-line-strong")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
