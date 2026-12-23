"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";
import type { EmployeeDetails, EmployeeSlideLink, SlidePosition } from "@/lib/employee-details";
import { EmployeeDetailView, PeekPhoto } from "./employee-details";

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
  const stage = useRef<HTMLDivElement>(null);
  const lastIndex = useRef(position.index);
  const wheel = useRef({ time: 0, distance: 0, consumed: false });
  const { previous, next } = position;

  const leftSlide = slides[position.index - 2];
  const rightSlide = slides[position.index];

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    const direction = Math.sign(position.index - lastIndex.current);
    lastIndex.current = position.index;
    if (direction && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      area.querySelector("article")?.animate(
        [
          { transform: `translateY(${direction * 28}px)`, opacity: 0.5 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 200, easing: "ease-out" },
      );
    }
  }, [person.id, position.index]);

  const navigate = useCallback((url?: string) => {
    if (pending || !url) return;
    startTransition(() => router.replace(url, { scroll: false }));
  }, [pending, router]);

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
      <header className="flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-divider bg-surface px-6 md:px-12">
        <h1 className="text-lg font-semibold text-heading">Meet the team</h1>
        {person.id === viewerId && myProfileHref && (
          <button
            type="button"
            className="sh-btn sh-btn--secondary sh-btn--sm"
            onClick={() => navigate(myProfileHref)}
          >
            Hồ sơ của tôi
          </button>
        )}
      </header>

      <div
        ref={stage}
        className="flex min-h-0 flex-1 items-center justify-center gap-10 overflow-hidden px-6 py-6 md:px-12"
        inert={pending || undefined}
        aria-busy={pending}
      >
        {leftSlide ? (
          <PeekPhoto
            slide={leftSlide}
            label={`Previous: ${leftSlide.username}`}
            onClick={() => navigate(previous)}
            disabled={pending}
          />
        ) : (
          <div className="hidden min-w-0 flex-[0_1_260px] md:block" />
        )}

        <div className="min-w-0 flex-[0_1_480px]">
          <EmployeeDetailView key={person.id} person={person} />
        </div>

        {rightSlide ? (
          <PeekPhoto
            slide={rightSlide}
            label={`Next: ${rightSlide.username}`}
            onClick={() => navigate(next)}
            disabled={pending}
          />
        ) : (
          <div className="hidden min-w-0 flex-[0_1_260px] md:block" />
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-center gap-6 pb-7 pt-2">
        <button
          type="button"
          aria-label="Previous colleague"
          disabled={!previous || pending}
          onClick={() => navigate(previous)}
          className="grid size-10 place-items-center rounded-full border border-divider bg-surface text-heading transition-colors hover:bg-surface-subtle disabled:cursor-default disabled:opacity-40"
        >
          <ArrowLeft aria-hidden size={20} strokeWidth={1.8} />
        </button>
        <span className="min-w-14 text-center text-sm tabular-nums text-muted" aria-live="polite">
          {position.index} of {position.count}
        </span>
        <button
          type="button"
          aria-label="Next colleague"
          disabled={!next || pending}
          onClick={() => navigate(next)}
          className="grid size-10 place-items-center rounded-full bg-heading text-surface transition-colors hover:opacity-90 disabled:cursor-default disabled:opacity-40"
        >
          <ArrowRight aria-hidden size={20} strokeWidth={1.8} />
        </button>
      </footer>
    </main>
  );
}
