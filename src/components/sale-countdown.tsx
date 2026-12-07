"use client";

import { useEffect, useState } from "react";

function parts(target: number, now: number) {
  const diff = Math.max(0, target - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

/**
 * Countdown driven ONLY by the promotion's real expiry date.
 * Renders nothing once expired (the banner itself hides server-side).
 */
export function SaleCountdown({ endsAt, labels }: { endsAt: string; labels: { days: string; hours: string; mins: string; secs: string } }) {
  const target = new Date(endsAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (Number.isNaN(target) || target <= now) return null;
  const { days, hours, minutes, seconds } = parts(target, now);
  const cells: Array<[number, string]> = [
    [days, labels.days],
    [hours, labels.hours],
    [minutes, labels.mins],
    [seconds, labels.secs],
  ];
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <div className="flex items-center gap-2 sm:gap-3" role="timer" aria-live="off">
      {cells.map(([value, label]) => (
        <div key={label} className="flex min-w-14 flex-col items-center rounded-xl border border-white/20 bg-white/10 px-2 py-2 sm:min-w-16">
          <span className="text-xl font-semibold tabular-nums text-white sm:text-2xl">{pad(value)}</span>
          <span className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-white/70">{label}</span>
        </div>
      ))}
    </div>
  );
}
