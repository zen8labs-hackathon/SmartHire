"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { EmployeeDetails, EmployeeSlideLink, SlidePosition } from "@/lib/employee-details";
import { EmployeeDetailView } from "./employee-details";

type DeckProps = {
  person: EmployeeDetails;
  position: SlidePosition;
  slides: EmployeeSlideLink[];
  viewerId?: string;
  myProfileHref?: string;
};

function atEdge(element: HTMLElement, delta: number) {
  return delta < 0
    ? element.scrollTop <= 1
    : element.scrollTop + element.clientHeight >= element.scrollHeight - 1;
}

export function SlideDeck({ person, position, slides, viewerId, myProfileHref }: DeckProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const lastIndex = useRef(position.index);
  const wheel = useRef({ time: 0, distance: 0, consumed: false });
  const { previous, next } = position;
  const nextName = slides[position.index]?.username;
  const pct = `${(position.index / position.count) * 100}%`;
  const isOwnSlide = person.id === viewerId;

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    const direction = Math.sign(position.index - lastIndex.current);
    lastIndex.current = position.index;
    if (direction && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      area.querySelector("article")?.animate(
        [
          { transform: `translateX(${direction * 24}px)`, opacity: 0.5 },
          { transform: "translateX(0)", opacity: 1 },
        ],
        { duration: 200, easing: "ease-out" },
      );
    }
  }, [person.id, position.index]);

  const navigate = useCallback((url?: string) => {
    if (pending || !url) return;
    startTransition(() => router.replace(url, { scroll: false }));
  }, [pending, router]);

  // Autoplay: use refs to avoid stale closures
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => navigateRef.current(nextRef.current), 12000);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    function move(delta: number) { navigate(delta > 0 ? next : previous); }

    function onWheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = horizontal ? event.deltaX : event.deltaY;
      if (!delta) return;
      const gesture = wheel.current;
      if (event.timeStamp - gesture.time > 180 || delta * gesture.distance < 0) {
        gesture.distance = 0;
        gesture.consumed = false;
      }
      gesture.time = event.timeStamp;
      if (pending || (!horizontal && !atEdge(area as HTMLElement, delta))) {
        gesture.consumed = true;
        return;
      }
      event.preventDefault();
      if (gesture.consumed) return;
      gesture.distance += delta * (event.deltaMode === 0 ? 1 : 32);
      if (Math.abs(gesture.distance) < 42) return;
      gesture.consumed = true;
      move(gesture.distance);
    }

    let touch: { x: number; y: number; top: boolean; bottom: boolean } | undefined;
    function onStart(event: TouchEvent) {
      const finger = event.touches[0];
      touch = event.touches.length === 1 && !pending ? {
        x: finger.clientX, y: finger.clientY,
        top: atEdge(area as HTMLElement, -1), bottom: atEdge(area as HTMLElement, 1),
      } : undefined;
    }
    function onEnd(event: TouchEvent) {
      const start = touch;
      touch = undefined;
      if (!start || event.touches.length || event.defaultPrevented) return;
      const dx = start.x - event.changedTouches[0].clientX;
      const dy = start.y - event.changedTouches[0].clientY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 55) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx);
      else if (dy > 0 ? start.bottom : start.top) move(dy);
    }

    function onKey(event: KeyboardEvent) {
      if (pending || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }

    area.addEventListener("wheel", onWheel, { passive: false });
    area.addEventListener("touchstart", onStart, { passive: true });
    area.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      area.removeEventListener("wheel", onWheel);
      area.removeEventListener("touchstart", onStart);
      area.removeEventListener("touchend", onEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, [pending, next, previous, navigate]);

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-surface-subtle text-foreground">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-divider bg-surface px-6 pb-4 pt-7 md:px-12">
        <div>
          <h1 className="text-xl font-semibold text-heading">Meet the team</h1>
          <p className="mt-0.5 text-sm text-muted">One colleague at a time.</p>
        </div>
        <button
          type="button"
          className="sh-btn sh-btn--secondary"
          onClick={() => setPlaying(p => !p)}
        >
          {playing ? (
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4v16l13-8z" />
            </svg>
          )}
          <span>{playing ? "Pause" : "Play slideshow"}</span>
        </button>
      </header>

      <div
        ref={stage}
        className="min-h-0 flex-1 overflow-y-auto"
        inert={pending || undefined}
        aria-busy={pending}
      >
        <EmployeeDetailView
          key={person.id}
          person={person}
          isOwnSlide={isOwnSlide}
          editHref={isOwnSlide ? myProfileHref : undefined}
        />
      </div>

      <footer className="flex shrink-0 items-center gap-5 border-t border-divider bg-surface px-6 pb-7 pt-4 md:px-12">
        <button
          type="button"
          aria-label="Previous colleague"
          disabled={!previous || pending}
          onClick={() => navigate(previous)}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-divider bg-surface text-heading transition-colors hover:bg-surface-subtle disabled:cursor-default disabled:opacity-40"
        >
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
        </button>
        <span className="shrink-0 text-sm tabular-nums text-muted" aria-live="polite">
          {position.index} of {position.count}
        </span>
        <div aria-hidden className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-neutral-200">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
            style={{ width: pct }}
          />
        </div>
        {nextName && (
          <span className="hidden shrink-0 text-sm text-muted sm:block">
            Next: <strong className="font-semibold text-foreground">{nextName}</strong>
          </span>
        )}
        <button
          type="button"
          aria-label="Next colleague"
          disabled={!next || pending}
          onClick={() => navigate(next)}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-heading text-surface transition-colors hover:opacity-90 disabled:cursor-default disabled:opacity-40"
        >
          <ArrowRight aria-hidden size={20} strokeWidth={1.8} />
        </button>
      </footer>
    </main>
  );
}
