"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, StarIcon } from "@/components/icons";
import { cn } from "@/lib/format";

export type TestimonialView = { id: string; authorName: string; city: string | null; quote: string; rating: number | null };

/** Swipeable testimonial carousel with previous/next controls. Only verified, published reviews reach it. */
export function TestimonialsCarousel({ items, verifiedLabel }: { items: TestimonialView[]; verifiedLabel: string }) {
  const [index, setIndex] = useState(0);
  if (!items.length) return null;
  const go = (target: number) => setIndex(((target % items.length) + items.length) % items.length);
  return (
    <div>
      <div className="overflow-hidden">
        <ul className="flex transition-transform duration-500 ease-soft" style={{ transform: `translateX(-${index * 100}%)` }} aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className="w-full shrink-0 pr-1">
              <blockquote className="rounded-2xl border border-line bg-white p-6 sm:p-8">
                {item.rating != null && (
                  <p className="flex gap-0.5 text-gold-deep" aria-label={`${item.rating}/5`}>
                    {Array.from({ length: 5 }, (_, star) => (
                      <StarIcon key={star} size={15} className={star < item.rating! ? "" : "opacity-25"} />
                    ))}
                  </p>
                )}
                <p className="mt-4 font-display text-xl italic leading-relaxed text-ink">“{item.quote}”</p>
                <footer className="mt-5 text-[12px] uppercase tracking-[0.14em] text-muted">
                  {item.authorName}
                  {item.city ? ` · ${item.city}` : ""}
                  <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-[10px] text-gold-deep">{verifiedLabel}</span>
                </footer>
              </blockquote>
            </li>
          ))}
        </ul>
      </div>
      {items.length > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={() => go(index - 1)} aria-label="Previous" className="icon-btn rounded-full border border-line">
            <ChevronLeftIcon size={18} />
          </button>
          <button type="button" onClick={() => go(index + 1)} aria-label="Next" className="icon-btn rounded-full border border-line">
            <ChevronRightIcon size={18} />
          </button>
          <div className="ml-2 flex gap-1.5" aria-hidden="true">
            {items.map((item, position) => (
              <span key={item.id} className={cn("h-1.5 rounded-full transition-all", position === index ? "w-6 bg-ink" : "w-1.5 bg-line-strong")} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
