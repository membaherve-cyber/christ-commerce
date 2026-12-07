"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { cn } from "@/lib/format";

/**
 * Product image with a magnifying-glass lens on mouse hover.
 * A circular lens follows the cursor and shows a ~2.2x zoom of the exact
 * area underneath, so visitors can inspect fabric, stitching, jewellery
 * detail or hair texture. Touch devices keep the native swipe/pinch
 * behaviour (the lens only renders where hover exists).
 */
export function ZoomLens({
  src,
  alt,
  sizes,
  eager = false,
  zoom = 2.2,
  lensSize = 170,
  className,
  imgClassName,
}: {
  src: string;
  alt: string;
  sizes: string;
  eager?: boolean;
  zoom?: number;
  lensSize?: number;
  className?: string;
  imgClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const onMove = (event: React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPos({
      x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
    });
  };

  return (
    <div
      ref={ref}
      data-zoom="true"
      onMouseMove={onMove}
      onMouseLeave={() => setPos(null)}
      className={cn("overflow-hidden", className)}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={eager}
        className={cn("object-cover", imgClassName)}
      />
      {pos && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-10 hidden rounded-full border-2 border-white/90 shadow-[0_12px_32px_rgba(0,0,0,0.3)] [@media(hover:hover)]:block"
          style={{
            width: lensSize,
            height: lensSize,
            left: `calc(${pos.x}% - ${lensSize / 2}px)`,
            top: `calc(${pos.y}% - ${lensSize / 2}px)`,
            backgroundImage: `url(${src})`,
            backgroundSize: `${zoom * 100}%`,
            backgroundPosition: `${pos.x}% ${pos.y}%`,
            backgroundRepeat: "no-repeat",
          }}
        />
      )}
    </div>
  );
}
