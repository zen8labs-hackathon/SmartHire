"use client";

import { Presentation } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";
import { EmployeeAvatar } from "@/app/admin/employees/employee-profile";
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
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const lastIndex = useRef(position.index);
  const wheel = useRef({ time: 0, distance: 0, consumed: false });
  const { previous, next } = position;

  useEffect(() => {
    const nav = list.current;
    if (!nav) return;
    const reveal = () => selected.current?.scrollIntoView({ block: "nearest", inline: "center" });
    const observer = new ResizeObserver(reveal);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    const direction = Math.sign(position.index - lastIndex.current);
    lastIndex.current = position.index;
    area.scrollTop = 0;
    selected.current?.scrollIntoView({ block: "nearest", inline: "center" });
    if (direction && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      area.firstElementChild?.animate([
        { transform: `translateY(${direction * 44}px)`, opacity: 0.5 },
        { transform: "translateY(0)", opacity: 1 },
      ], { duration: 220, easing: "ease-out" });
    }
  }, [person.id, position.index]);

  const navigate = useCallback((url?: string) => {
    if (pending || !url) return;
    startTransition(() => router.replace(url, { scroll: false }));
  }, [pending, router]);

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    function move(delta: number) {
      navigate(delta > 0 ? next : previous);
    }

    // A trackpad can send many events after fingers leave the pad. Consume
    // only one slide per gesture, including while the next profile loads.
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
      if (pending || (!horizontal && !atEdge(area!, delta))) {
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
        top: atEdge(area!, -1), bottom: atEdge(area!, 1),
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
      <header className="flex min-h-16 shrink-0 items-center justify-between gap-2 border-b border-divider bg-surface px-4 md:px-6">
        <h1 className="flex items-center gap-3 text-page font-semibold text-heading">
          <Presentation aria-hidden size={22} className="hidden sm:block" /> Hồ sơ nhân viên
        </h1>
        <div className="flex items-center gap-4">
          {person.id === viewerId && myProfileHref && (
            <button
              type="button"
              className="sh-btn sh-btn--secondary sh-btn--sm"
              onClick={() => navigate(myProfileHref)}
            >
              Hồ sơ của tôi
            </button>
          )}
          <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-surface-subtle sm:block">
            <div className="h-full rounded-full bg-heading motion-safe:transition-all"
              style={{ width: `${100 * position.index / position.count}%` }} />
          </div>
          <span className="whitespace-nowrap text-sm font-medium tabular-nums text-heading" aria-live="polite">
            {position.index} / {position.count}
          </span>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav ref={list} aria-label="Nhân viên" className="shrink-0 overflow-auto overscroll-contain border-b border-divider bg-surface p-3 md:w-60 md:border-r md:border-b-0 md:p-4 xl:w-72">
          <h2 className="mb-3 hidden px-1 text-sm font-semibold text-muted md:block">Nhân viên</h2>
          <ol className="flex w-max min-w-full gap-2 md:w-full md:flex-col">
            {slides.map((slide, i) => {
              const active = slide.id === person.id;
              return (
                <li key={slide.id} className="shrink-0">
                  <button
                    ref={active ? selected : undefined}
                    type="button"
                    aria-current={active ? "step" : undefined}
                    aria-label={slide.username}
                    disabled={pending}
                    onClick={() => !active && navigate(slide.href)}
                    className={`flex max-w-64 items-center gap-3 rounded-xl border p-2.5 text-left md:w-full md:py-4 ${active
                      ? "border-heading bg-emerald-50 text-heading ring-1 ring-inset ring-heading"
                      : "border-divider hover:bg-surface-subtle"} disabled:cursor-default`}
                  >
                    <span className="text-xs tabular-nums text-muted">{i + 1}</span>
                    <EmployeeAvatar person={slide} size={36} />
                    <span className="min-w-0 truncate text-sm font-semibold" title={slide.username}>{slide.username}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <div ref={stage} role="region" aria-label="Trang hồ sơ nhân viên" aria-busy={pending}
          className="flex min-h-0 min-w-0 flex-1 touch-pan-y touch-pinch-zoom flex-col overflow-y-auto overscroll-contain p-3 md:p-6 xl:p-10">
          <div className="mx-auto my-auto w-full max-w-6xl shrink-0 [&_.sh-avatar]:text-4xl" inert={pending}>
            <EmployeeDetailView key={person.id} person={person} />
          </div>
        </div>
      </div>
    </main>
  );
}
