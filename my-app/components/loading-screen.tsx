"use client";

import { Plane } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SplitFlapBoard } from "@/lib/split-flap-board";

/**
 * "Departures" loader.
 *
 * A split-flap departure board fills the screen as a dimmed backdrop. The site's sections are
 * the flights; yours, MH026 to PORTFOLIO, sits on top with lit text and moves
 * BOARDING → IN FLIGHT → LANDING as the page loads. At 100% the board drifts up and dissolves
 * while the home page's intro starts underneath.
 *
 * The board is one canvas (lib/split-flap-board.ts) and progress is written straight to the DOM, all
 * from a single rAF loop; React only re-renders when the status stage changes. On phones the board
 * becomes one column of big tiles.
 *
 * Reduced motion: no flap animation.
 */

const MIN_MS_FIRST = 4200;
const MIN_MS_REPEAT = 1800;
const MAX_MS = 6500;
const SESSION_KEY = "mh:loader-seen";
/** After 100%: a short beat, then cross-fade into the page. */
const EXIT_HOLD_MS = 450;
const EXIT_MS = 1100;
/** Gap between starting the fade and starting the page under it. */
const REVEAL_DELAY_MS = 60;
const EXIT_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

// ---- Board data --------------------------------------------------------------

/** `color` is used in the footer; `dim` is the softer version shown on the board. */
type Status = { text: string; color: string; dim: string };

/** The visitor's flight: it lands as the page arrives, matching the plane on the progress track. */
const STATUS_BY_STAGE: Status[] = [
  { text: "BOARDING", color: "#fbbf24", dim: "rgba(251, 191, 36, 0.62)" },
  { text: "IN FLIGHT", color: "#ededed", dim: "rgba(237, 237, 237, 0.62)" },
  { text: "LANDING", color: "#4ade80", dim: "rgba(74, 222, 128, 0.62)" },
];
const LAST_STAGE = STATUS_BY_STAGE.length - 1;

// Thresholds leave each status time to finish flipping; nothing changes at 100%, so the exit
// never cuts off a flip.
const stageOf = (pct: number) => (pct >= 75 ? LAST_STAGE : pct >= 36 ? 1 : 0);

/** Background flights; only as many as fit the screen are rendered. */
const OTHER_FLIGHTS = [
  { flight: "MH101", dest: "ABOUT", status: "ON TIME" },
  { flight: "MH204", dest: "PROJECTS", status: "ON TIME" },
  { flight: "MH318", dest: "EXPERIENCE", status: "BOARDING" },
  { flight: "MH355", dest: "EDUCATION", status: "ON TIME" },
  { flight: "MH409", dest: "TECH STACK", status: "SCHEDULED" },
  { flight: "MH442", dest: "CONTACT", status: "SCHEDULED" },
  { flight: "MH517", dest: "AWARDS", status: "DELAYED" },
  { flight: "MH560", dest: "CERTS", status: "SCHEDULED" },
  { flight: "MH603", dest: "SCOREBOARD", status: "ON TIME" },
  { flight: "MH688", dest: "MUMBAI", status: "SCHEDULED" },
  { flight: "MH712", dest: "TORONTO", status: "ON TIME" },
  { flight: "MH790", dest: "REFERENCES", status: "SCHEDULED" },
  { flight: "MH812", dest: "GITHUB", status: "ON TIME" },
  { flight: "MH847", dest: "HACKATHONS", status: "SCHEDULED" },
  { flight: "MH903", dest: "CLOUD", status: "ON TIME" },
  { flight: "MH936", dest: "DESIGN", status: "DELAYED" },
  { flight: "MH958", dest: "VANCOUVER", status: "SCHEDULED" },
  { flight: "MH977", dest: "SIDE QUEST", status: "ON TIME" },
];

const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

// ---- Loader ------------------------------------------------------------------

interface LoadingScreenProps {
  /** Loading hit 100%: show the site and start the hero intro. */
  onReveal: () => void;
  /** Unmount the loader. */
  onComplete: () => void;
}

export function LoadingScreen({ onReveal, onComplete }: LoadingScreenProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const cbRef = useRef({ onReveal, onComplete });
  useEffect(() => {
    cbRef.current = { onReveal, onComplete };
  }, [onReveal, onComplete]);

  const [stage, setStage] = useState(0);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const root = rootRef.current!;
    document.body.style.overflow = "hidden";

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let repeat = false;
    try {
      repeat = sessionStorage.getItem(SESSION_KEY) === "1";
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    const minMs = prefersReduced ? 500 : repeat ? MIN_MS_REPEAT : MIN_MS_FIRST;

    const canvas = canvasRef.current!;
    const boardEl = boardRef.current!;
    const flaps = new SplitFlapBoard(
      canvas,
      { flight: "MH026", dest: "PORTFOLIO", status: STATUS_BY_STAGE[0].text },
      STATUS_BY_STAGE[0].dim,
      OTHER_FLIGHTS,
      prefersReduced
    );
    const REM = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const fit = () => flaps.resize(parseFloat(getComputedStyle(boardEl).getPropertyValue("--pad")) * REM);
    const observer = new ResizeObserver(fit);
    let alive = true;
    document.fonts?.load(`500 40px ${getComputedStyle(canvas).fontFamily}`, "MH026").then(
      () => alive && flaps.refresh(),
      () => {}
    );

    let loaded = document.readyState === "complete";
    const onLoad = () => (loaded = true);
    window.addEventListener("load", onLoad, { once: true });

    let skip = false;
    const onSkip = () => (skip = true);
    window.addEventListener("keydown", onSkip);
    root.addEventListener("pointerdown", onSkip);

    // At 100%: hold briefly, then start the home page underneath and dissolve the board
    // over it. Plain CSS transitions on transform/opacity, so the compositor does the work.
    const timers: ReturnType<typeof setTimeout>[] = [];
    const depart = () => {
      const hold = prefersReduced || skip ? 0 : EXIT_HOLD_MS;
      const dur = prefersReduced ? 300 : EXIT_MS;
      timers.push(
        setTimeout(() => {
          document.body.style.overflow = "";
          root.style.pointerEvents = "none";
          root.style.transition = `opacity ${dur}ms ${EXIT_EASE}`;
          root.style.opacity = "0";
          const board = boardRef.current;
          if (board && !prefersReduced) {
            board.style.transition = `transform ${dur}ms ${EXIT_EASE}`;
            board.style.transform = "translate3d(0, -6%, 0) scale(1.04)";
          }
          const fg = fgRef.current;
          if (fg) {
            fg.style.transition = `opacity ${dur * 0.5}ms ease-out`;
            fg.style.opacity = "0";
          }
        }, hold),
        // Once the fade is running on the compositor, so mounting the page can't hold it up.
        setTimeout(() => cbRef.current.onReveal(), hold + REVEAL_DELAY_MS),
        setTimeout(() => cbRef.current.onComplete(), hold + dur + 50)
      );
    };

    let t0 = 0;
    let last = 0;
    let done = false;
    let raf = 0;
    let prog = 0;
    let lastPct = -1;
    let lastStage = 0;
    let first = true;

    const frame = (t: number) => {
      if (first) {
        first = false;
        t0 = last = t;
        setNow(new Date());
        fit();
        observer.observe(canvas);
        canvas.style.opacity = "1";
      }
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      flaps.draw(t);
      raf = requestAnimationFrame(frame);
      if (done) return; // keep drawing until we unmount; nothing else left to do

      const elapsed = t - t0;
      const timeP = Math.min(1, elapsed / minMs);
      const target = skip || elapsed > MAX_MS ? 1 : loaded ? timeP : Math.min(timeP, 0.9);
      // Same easing at any frame rate.
      prog += (target - prog) * (1 - Math.exp(-dt * (skip ? 20 : 5)));
      if (target === 1 && prog > 0.995) prog = 1;

      // Smooth, sub-percent motion for the bar and plane; text only when the number changes.
      if (barRef.current) barRef.current.style.transform = `scaleX(${prog})`;
      if (planeRef.current) planeRef.current.style.transform = `translate3d(${prog * 100}%, 0, 0)`;
      const p = Math.round(prog * 100);
      if (p !== lastPct) {
        lastPct = p;
        if (pctRef.current) pctRef.current.textContent = `${String(p).padStart(3, "0")}%`;
        root.setAttribute("aria-label", `Loading, ${p}%`);
        // The repeat-visit loader is too short to flip through all three.
        const s = repeat ? LAST_STAGE : stageOf(p);
        if (s !== lastStage) {
          lastStage = s;
          flaps.setStatus(STATUS_BY_STAGE[s].text, STATUS_BY_STAGE[s].dim, t);
          setStage(s);
        }
      }

      if (prog >= 1) {
        done = true;
        depart();
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      observer.disconnect();
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("keydown", onSkip);
      root.removeEventListener("pointerdown", onSkip);
      document.body.style.overflow = "";
    };
  }, []);

  const status = STATUS_BY_STAGE[stage];

  return (
    <div
      ref={rootRef}
      role="status"
      aria-label="Loading, 0%"
      className="fixed inset-0 z-[100] touch-manipulation select-none overflow-hidden bg-black text-[#ededed] will-change-[opacity]"
    >
      {/* ---------- Full-screen board (backdrop) ---------- */}
      <div
        ref={boardRef}
        aria-hidden="true"
        className="absolute inset-x-0 bottom-32 top-28 origin-top will-change-transform [--pad:1.5rem] md:bottom-28 md:top-28 md:[--pad:2.5rem] [@media(max-height:480px)]:bottom-24 [@media(max-height:480px)]:top-20"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            opacity: 0,
            transition: "opacity 500ms ease-out",
          }}
        />
        {/* Fade the bottom rows out. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b md:h-1/3 from-transparent to-black" />
      </div>

      {/* ---------- Foreground ---------- */}
      <div ref={fgRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute inset-x-6 top-[max(1.5rem,env(safe-area-inset-top))] flex items-start justify-between md:inset-x-10 md:top-8 [@media(max-height:480px)]:top-4">
          <div className="leading-none">
            <div className="text-2xl font-semibold tracking-tight md:text-4xl [@media(max-height:480px)]:text-2xl">Departures</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] opacity-40 md:text-xs">
              Départs<span className="max-sm:hidden"> · YUL Montréal</span>
            </div>
          </div>
          <div className="text-right leading-none">
            <div className="font-mono text-2xl tabular-nums opacity-80 md:text-4xl [@media(max-height:480px)]:text-2xl">{now ? hhmm(now) : "\u00a0"}</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] opacity-40 md:text-xs">
              Mohammed Huzaifa
            </div>
          </div>
        </div>

        {/* Flight path progress */}
        <div className="absolute inset-x-6 bottom-[max(1.5rem,env(safe-area-inset-bottom))] font-mono text-[11px] uppercase tracking-[0.2em] md:inset-x-10 md:bottom-8 md:text-xs md:tracking-[0.25em] [@media(max-height:480px)]:bottom-3">
          <div className="mb-3 flex justify-between">
            <span>
              YUL <span className="opacity-40">→</span> MH026
            </span>
            <span className="tabular-nums">
              <span style={{ color: status.color }} className="opacity-80">
                {status.text}
              </span>
              <span className="opacity-40"> · </span>
              <span ref={pctRef}>000%</span>
            </span>
          </div>
          <div className="relative h-4">
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/20" />
            <div
              ref={barRef}
              className="absolute inset-x-0 top-1/2 h-px origin-left -translate-y-1/2 bg-[#ededed] will-change-transform"
              style={{ transform: "scaleX(0)" }}
            />
            <div ref={planeRef} className="absolute inset-0 will-change-transform" style={{ transform: "translate3d(0,0,0)" }}>
              <Plane
                className="absolute left-0 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 fill-[#ededed]"
                strokeWidth={1.5}
              />
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] tracking-[0.25em] opacity-45 md:text-[10px] md:opacity-30 [@media(max-height:480px)]:mt-1">
            <span className="md:hidden">tap</span>
            <span className="hidden md:inline">press any key</span> to skip
          </p>
        </div>
      </div>
    </div>
  );
}
