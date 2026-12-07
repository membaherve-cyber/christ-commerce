"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Scroll-scrubbed hero: a tall scroll track (250vh) pins a full-viewport
 * stage while the visitor scrolls, and the scroll position drives the video
 * playhead with an eased glide. The video stays paused — scroll is the only
 * transport control. Reduced-motion visitors get a still first frame, and the
 * render loop sleeps while the hero is off-screen.
 */
export function HeroScrub({
  src,
  poster,
  label,
  children,
}: {
  src: string;
  poster: string;
  label: string;
  children: ReactNode;
}) {
  const trackRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const video = videoRef.current;
    if (!track || !video) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let targetTime = 0;
    let smoothTime = 0;
    let rafId = 0;
    let touchUnlocked = false;
    let visible = true;

    // iOS requires a user-gesture-initiated play before programmatic seeks work.
    const unlockVideo = () => {
      if (touchUnlocked) return;
      touchUnlocked = true;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(() => video.pause()).catch(() => undefined);
      } else {
        video.pause();
      }
    };

    const computeTargetTime = () => {
      if (!video.duration || Number.isNaN(video.duration)) return;
      const scrollableDistance = track.offsetHeight - window.innerHeight;
      if (scrollableDistance <= 0) return;
      const rawProgress = -track.getBoundingClientRect().top / scrollableDistance;
      const progress = Math.min(1, Math.max(0, rawProgress));
      // Stop a hair before the exact duration to avoid 'ended' edge states.
      const safeDuration = Math.max(0, video.duration - 0.04);
      targetTime = reduced.matches ? 0 : progress * safeDuration;
    };

    const renderLoop = () => {
      if (visible && video.readyState >= 2 && video.duration > 0) {
        smoothTime += (targetTime - smoothTime) * 0.18;
        if (Math.abs(video.currentTime - smoothTime) > 0.015) {
          try {
            video.currentTime = smoothTime;
          } catch {
            // Ignore transient seek errors while decoding.
          }
        }
      }
      rafId = window.requestAnimationFrame(renderLoop);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0 },
    );

    window.addEventListener("touchstart", unlockVideo, { passive: true, once: true });
    window.addEventListener("scroll", computeTargetTime, { passive: true });
    window.addEventListener("resize", computeTargetTime);
    video.addEventListener("loadedmetadata", computeTargetTime);
    reduced.addEventListener("change", computeTargetTime);
    observer.observe(track);
    computeTargetTime();
    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("touchstart", unlockVideo);
      window.removeEventListener("scroll", computeTargetTime);
      window.removeEventListener("resize", computeTargetTime);
      video.removeEventListener("loadedmetadata", computeTargetTime);
      reduced.removeEventListener("change", computeTargetTime);
    };
  }, [src]);

  return (
    <section ref={trackRef} className="relative bg-white" style={{ height: "250vh" }}>
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          src={src}
          muted
          playsInline
          preload="auto"
          poster={poster}
          aria-label={label}
        />
        {children}
      </div>
    </section>
  );
}
