"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import Image from "next/image";
import { hapticManager } from "@/lib/haptic-manager";

/**
 * Certificates as a pilot's licence: each certificate is a logged type rating (with a code like
 * AWS-03), grouped into rating classes by issuer. Filters pick a class; opening a rating shows the
 * original in an inspection view (arrow keys / swipe to move through, Esc to close).
 */

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  date: string;
  image: string;
}

/** Rating classes, in display order, with the prefix used in rating codes. */
const CLASSES: { issuer: string; label: string; name: string; prefix: string }[] = [
  { issuer: "AWS", label: "AWS", name: "Amazon Web Services", prefix: "AWS" },
  { issuer: "Microsoft", label: "Microsoft", name: "Microsoft", prefix: "MSFT" },
  { issuer: "Angular", label: "Angular", name: "Angular", prefix: "NG" },
  { issuer: "Other", label: "Other", name: "General", prefix: "GEN" },
];

const noSubscribe = () => () => {};

type Rating = Certificate & { code: string; classLabel: string };

function useRatings(certificates: Certificate[]) {
  return useMemo(() => {
    const known = new Set(CLASSES.map((c) => c.issuer));
    const ratings: Rating[] = [];
    CLASSES.forEach((cls) => {
      certificates
        .filter((c) => (known.has(c.issuer) ? c.issuer === cls.issuer : cls.issuer === "Other"))
        .forEach((c, i) => ratings.push({ ...c, code: `${cls.prefix}-${String(i + 1).padStart(2, "0")}`, classLabel: cls.label }));
    });
    return ratings;
  }, [certificates]);
}

function RatingTile({ rating, index, onOpen }: { rating: Rating; index: number; onOpen: () => void }) {
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: (index % 4) * 0.05 }}
      onClick={onOpen}
      // Phones: a logbook row (thumbnail beside text). From sm up: a card.
      className="group flex w-full items-center gap-4 py-3 text-left transition-colors active:bg-white/5 sm:flex-col sm:items-stretch sm:gap-0 sm:py-0 sm:active:bg-transparent"
    >
      <span className="relative block aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-md ring-1 sm:w-auto ring-white/10 transition group-hover:ring-red-400/50">
        <Image
          src={rating.image}
          alt={rating.title}
          fill
          sizes="(max-width: 639px) 112px, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          draggable={false}
        />
        {/* Rating code, like an endorsement number */}
        <span className="absolute left-2 top-2 hidden rounded-sm bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.15em] text-white backdrop-blur-sm sm:block">
          {rating.code}
        </span>
        {/* Inspection stamp on hover */}
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-3 hidden h-[68px] w-[68px] rotate-[-14deg] scale-75 sm:flex items-center justify-center rounded-full border-2 border-red-500 font-mono text-[10px] font-black uppercase leading-tight tracking-widest text-red-400 opacity-0 shadow-[inset_0_0_0_3px_rgba(0,0,0,0.85),inset_0_0_0_4px_rgba(239,68,68,0.7)] transition duration-300 group-hover:scale-100 group-hover:opacity-100"
          style={{ background: "rgba(0,0,0,0.85)" }}
        >
          <span className="text-center">
            Rated
            <br />
            {rating.date}
          </span>
        </span>
      </span>
      <span className="min-w-0 flex-1 sm:block">
        <span className="block font-mono text-[11px] font-semibold tracking-[0.15em] text-red-400 sm:hidden">
          {rating.code}
        </span>
        <span className="mt-1 block text-[15px] font-medium leading-snug text-white/90 transition-colors group-hover:text-white sm:mt-2.5 sm:line-clamp-2 sm:text-sm">
          {rating.title}
        </span>
        <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.15em] text-white/55 sm:text-[10px] sm:tracking-[0.2em] sm:text-white/40">
          {rating.issuer} · {rating.date}
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-white/30 sm:hidden" />
    </motion.button>
  );
}

export function CertificateGallery({ certificates }: { certificates: Certificate[] }) {
  const ratings = useRatings(certificates);
  const [filter, setFilter] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const classes = CLASSES.map((c) => ({ ...c, count: ratings.filter((r) => r.classLabel === c.label).length })).filter(
    (c) => c.count > 0,
  );
  const visible = filter ? ratings.filter((r) => r.classLabel === filter) : ratings;
  const years = ratings.map((r) => Number(r.date)).filter(Boolean);

  const step = useCallback(
    (dir: 1 | -1) => {
      setOpen((i) => {
        if (i === null) return i;
        const next = i + dir;
        if (next < 0 || next >= visible.length) return i;
        hapticManager.light();
        return next;
      });
    },
    [visible.length],
  );

  // Keyboard and scroll lock while inspecting
  useEffect(() => {
    if (open === null) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, step]);

  const current = open !== null ? visible[open] : null;

  return (
    <>
      {/* Licence summary */}
      <dl className="mb-6 grid grid-cols-4 gap-x-2 border-y border-white/10 py-4 font-mono text-[10px] uppercase tracking-wider sm:mb-8 sm:flex sm:flex-wrap sm:gap-x-10 sm:gap-y-3 sm:border-0 sm:py-0 sm:tracking-[0.2em]">
        {[
          ["Ratings", String(ratings.length)],
          ["Issuers", String(classes.length)],
          ["Latest", years.length ? String(Math.max(...years)) : "—"],
          ["Status", "Current"],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-white/50 sm:text-white/35">{k}</dt>
            <dd className="mt-1 text-sm font-semibold min-[360px]:text-base sm:text-lg tracking-normal text-white">{v}</dd>
          </div>
        ))}
      </dl>

      {/* Rating class filter: one swipeable row on phones */}
      <div
        className="-mx-4 mb-8 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 md:mb-12 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Filter by rating class"
      >
        {[{ label: null as string | null, count: ratings.length }, ...classes.map((c) => ({ label: c.label as string | null, count: c.count }))].map(
          ({ label, count }) => {
            const active = filter === label;
            return (
              <button
                key={label ?? "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  hapticManager.light();
                  // Centre the tab by scrolling the strip only (scrollIntoView would also pan the page).
                  const tab = e.currentTarget;
                  const strip = tab.parentElement;
                  strip?.scrollTo({
                    left: tab.offsetLeft - strip.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2,
                    behavior: "smooth",
                  });
                  setFilter(label);
                }}
                className={`inline-flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-md border px-4 font-mono text-[11px] uppercase tracking-wider transition-colors md:min-h-0 md:px-4 md:py-2 md:text-[11px] md:tracking-widest ${
                  active ? "border-white bg-white text-black" : "border-white/15 text-white/70 hover:border-white/40 hover:text-white"
                }`}
              >
                {label ?? "All ratings"} <span className={active ? "text-black/50" : "text-white/40"}>{count}</span>
              </button>
            );
          },
        )}
      </div>

      {/* Ratings, grouped by class */}
      <div className="space-y-10 sm:space-y-14">
        {(filter ? classes.filter((c) => c.label === filter) : classes).map((cls) => {
          const inClass = visible.filter((r) => r.classLabel === cls.label);
          return (
            <section key={cls.label} aria-labelledby={`class-${cls.prefix}`}>
              <div className="mb-1 flex items-end justify-between gap-4 sm:mb-5 sm:items-baseline">
                <h2 id={`class-${cls.prefix}`} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-red-400 sm:text-xs sm:tracking-[0.3em]">Class · {cls.prefix}</span>
                  <span className="text-xl font-semibold text-white md:text-2xl">{cls.name}</span>
                </h2>
                <span className="shrink-0 pb-1 font-mono text-[11px] uppercase tracking-wider text-white/50 sm:pb-0 sm:text-[10px] sm:tracking-[0.2em] sm:text-white/35">
                  {cls.count} {cls.count === 1 ? "rating" : "ratings"}
                </span>
              </div>
              <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-8 sm:divide-y-0 md:grid-cols-3 lg:grid-cols-4">
                {inClass.map((r, i) => (
                  <RatingTile
                    key={r.id}
                    rating={r}
                    index={i}
                    onOpen={() => {
                      hapticManager.medium();
                      setOpen(visible.indexOf(r));
                    }}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Inspection view: on <body> so it sits above the navigation and Explore button */}
      {mounted &&
        createPortal(
      <AnimatePresence>
        {current && open !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-x-0 top-0 z-[70] flex h-dvh flex-col bg-black/95 backdrop-blur-sm"
            onClick={() => setOpen(null)}
            onTouchStart={(e) => {
              // One finger only: two is a pinch-zoom.
              touchStart.current =
                e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
            }}
            onTouchEnd={(e) => {
              const from = touchStart.current;
              touchStart.current = null;
              if (!from) return;
              const dx = from.x - e.changedTouches[0].clientX;
              const dy = from.y - e.changedTouches[0].clientY;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx > 0 ? 1 : -1);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={current.title}
          >
            {/* Top bar */}
            <div
              className="flex items-start justify-between gap-4 px-4 py-4 md:px-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-wider text-red-400 md:text-[10px] md:tracking-[0.25em]">
                  Rating {current.code} · Issued {current.date}
                  <span className="hidden md:inline">
                    {" "}
                    · {open + 1}/{visible.length}
                  </span>
                </p>
                <p className="mt-1 text-base font-semibold leading-snug md:truncate text-white md:text-lg">{current.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white md:h-9 md:w-9 transition-colors hover:bg-white/20"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* The certificate */}
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3 md:px-20 md:pb-6">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                className="relative h-full w-full max-w-5xl"
                onClick={(e) => e.stopPropagation()}
              >
                <Image
                  src={current.image}
                  alt={current.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 90vw"
                  className="object-contain"
                  draggable={false}
                  priority
                  unoptimized
                />
              </motion.div>

              {open > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    step(-1);
                  }}
                  className="absolute left-6 hidden rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:block"
                  aria-label="Previous rating"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {open < visible.length - 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    step(1);
                  }}
                  className="absolute right-6 hidden rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:block"
                  aria-label="Next rating"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Phones: controls in thumb reach, off the certificate */}
            <div
              className="flex items-center justify-between gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={open === 0}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/25 disabled:opacity-30"
                aria-label="Previous rating"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="flex flex-col items-center gap-1">
                <span className="font-mono text-xs tabular-nums text-white/70">
                  {open + 1} / {visible.length}
                </span>
                <a
                  href={encodeURI(current.image)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 px-3 text-sm text-white underline-offset-4 active:underline"
                >
                  <Maximize2 className="h-4 w-4" /> View full size
                </a>
              </div>
              <button
                type="button"
                onClick={() => step(1)}
                disabled={open >= visible.length - 1}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/25 disabled:opacity-30"
                aria-label="Next rating"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
