import Image from "next/image";
import { cn } from "@/lib/format";

/**
 * Christ Commerce brand lockup.
 * The coin sign is the official artwork (public/images/brand/) derived from
 * the brand script: transparent background, no wordmark baked in, slightly
 * enlarged disc. Used AS-IS — never redrawn or recolored; only technically
 * resized copies are served for web delivery. It sits beside a black-and-gold
 * blended "CHRIST COMMERCE" wordmark.
 */
export function BrandImage({ size = 44, className, priority = false }: { size?: number; className?: string; priority?: boolean }) {
  return (
    <Image
      src="/images/brand/christ-commerce-mark-512.png"
      alt="Christ Commerce"
      width={size}
      height={size}
      sizes={`${size}px`}
      priority={priority}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

/** Wordmark in a black-to-gold blend (gold-on-dark variant for dark surfaces). */
export function Wordmark({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <span
      className={cn(
        "bg-gradient-to-r bg-clip-text font-display font-semibold uppercase text-transparent",
        tone === "dark" ? "from-ink via-gold-deep to-ink" : "from-[#f2dda0] via-gold to-[#f2dda0]",
        className,
      )}
    >
      Christ Commerce
    </span>
  );
}

/** Full lockup: official logo file + blended wordmark. */
export function BrandLogo({
  markSize = 44,
  textClassName,
  tone = "dark",
  className,
  priority = false,
}: {
  markSize?: number;
  textClassName?: string;
  tone?: "dark" | "light";
  className?: string;
  priority?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandImage size={markSize} priority={priority} />
      <Wordmark tone={tone} className={textClassName} />
    </span>
  );
}
