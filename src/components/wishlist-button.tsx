"use client";

import { HeartIcon } from "@/components/icons";
import { toggleWishlist, useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/format";

export function WishlistButton({ productId, addLabel, removeLabel }: { productId: string; addLabel: string; removeLabel: string }) {
  const ids = useWishlist();
  const active = ids.includes(productId);
  const label = active ? removeLabel : addLabel;
  return (
    <button
      type="button"
      onClick={() => toggleWishlist(productId)}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn("absolute right-2 top-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 transition-colors hover:bg-white", active ? "text-sale" : "text-ink")}
    >
      <HeartIcon size={18} filled={active} />
    </button>
  );
}
