"use client";

import { Plane } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";

/**
 * "Departures" loader.
 *
 * A split-flap departure board fills the screen as a dimmed backdrop. The site's sections are
 * the flights; yours, MH026 to PORTFOLIO, sits on top with lit text and moves
 * BOARDING → IN FLIGHT → LANDING as the page loads. At 100% the board drifts up and dissolves
 * while the home page's intro starts underneath.
 *
 * Performance notes (this runs on first paint, so it must not stutter):
 * - Every flap advances on ONE shared ticker, so all flips in a step land in a single React commit.
 * - Progress (percentage, bar, plane) is written straight to the DOM; React only re-renders the
 *   board when the status stage changes.
 * - Only the rows that fit on screen are rendered.
 *
 * Reduced motion: no flap animation.
 */

const MIN_MS_FIRST = 4200;
const MIN_MS_REPEAT = 1800;
const MAX_MS = 6500;
const SESSION_KEY = "mh:loader-seen";
/** After 100%: a short beat, then cross-fade into the page. */
const EXIT_HOLD_MS = 450;
const EXIT_MS = 1000;
const EXIT_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

// ---- Shared flap ticker ------------------------------------------------------

/** One flip per step; the CSS animates each half in FLAP_STEP_MS / 2 (see .flap in globals.css). */
const FLAP_STEP_MS = 140;
const tickSubs = new Set<() => void>();
let tickTimer: ReturnType<typeof setInterval> | null = null;

function onTick(fn: () => void) {
  tickSubs.add(fn);
  if (!tickTimer) {
    tickTimer = setInterval(() => {
      for (const f of Array.from(tickSubs)) f();
    }, FLAP_STEP_MS);
  }
  return () => {
    tickSubs.delete(fn);
    if (!tickSubs.size && tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  };
}

// ---- Split-flap ------------------------------------------------------------

const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-.";
/** At most this many flips per change, so the board settles quickly. */
const MAX_STEPS = 8;

const FlapChar = memo(function FlapChar({
  char,
  delay,
  instant,
}: {
  char: string;
  delay: number;
  instant: boolean;
}) {
  const [s, setS] = useState({ prev: " ", next: " ", n: 0 });
  const cur = useRef(" ");

  useEffect(() => {
    if (instant) return;
    const target = CHARSET.includes(char) ? char : " ";
    if (cur.current === target) return;
    let wait = Math.round(delay / FLAP_STEP_MS);
    const off = onTick(() => {
      if (wait > 0) {
        wait--;
        return;
      }
      const c = cur.current;
      if (c === target) {
        off();
        return;
      }
      const L = CHARSET.length;
      const ci = CHARSET.indexOf(c);
      const ti = CHARSET.indexOf(target);
      const dist = (ti - ci + L) % L;
      const ni = dist > MAX_STEPS ? (ti - MAX_STEPS + 1 + L) % L : (ci + 1) % L;
      const next = CHARSET[ni];
      cur.current = next;
      setS((x) => ({ prev: c, next, n: x.n + 1 }));
    });
    return off;
  }, [char, delay, instant]);

  const { prev, next, n } = instant ? { prev: char, next: char, n: 0 } : s;
  return (
    <span className="flap">
      <span className="flap-half flap-top">
        <span>{next}</span>
      </span>
      <span className="flap-half flap-bottom">
        <span>{prev}</span>
      </span>
      {n > 0 && (
        <>
          <span key={`t${n}`} className="flap-half flap-top flap-leaf-top">
            <span>{prev}</span>
          </span>
          <span key={`b${n}`} className="flap-half flap-bottom flap-leaf-bottom">
            <span>{next}</span>
          </span>
        </>
      )}
    </span>
  );
});

function FlapText({ text, len, delay, instant }: { text: string; len: number; delay: number; instant: boolean }) {
  const chars = text.toUpperCase().padEnd(len).slice(0, len).split("");
  return (
    <span className="inline-flex whitespace-nowrap">
      {chars.map((c, i) => (
        <FlapChar key={i} char={c} delay={delay + i * 30} instant={instant} />
      ))}
    </span>
  );
}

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

/** Each flap is 0.74em wide + 0.04em gap = 0.78em per character (see .flap in globals.css). */
const CHAR_EM = 0.78;
const COLS = [
  { label: "Flight", len: 5 },
  { label: "Destination", len: 10 },
  { label: "Status", len: 9 },
];
/** Total board width in em: all characters plus a minimum gap between the columns. */
const BOARD_EM = COLS.reduce((sum, c) => sum + c.len * CHAR_EM, 0) + (COLS.length - 1) * 0.5;
/** Row height in em: flap (1.35) + vertical padding (2 × 0.3). */
const ROW_EM = 1.95;
/** Background rows below this index appear already settled instead of flipping in. */
const ANIMATED_ROWS = 7;

const BoardRow = memo(function BoardRow({
  cells,
  delay,
  instant,
  color = "rgba(237, 237, 237, 0.22)",
  statusColor,
}: {
  cells: [string, string, string];
  delay: number;
  instant: boolean;
  /** Text colour only; every row's tiles look the same. */
  color?: string;
  statusColor?: string;
}) {
  return (
    <div className="flex items-center justify-between py-[0.3em]">
      {cells.map((text, c) => (
        <span
          key={c}
          className="flex"
          style={{
            width: `${COLS[c].len * CHAR_EM}em`,
            color: c === 2 && statusColor ? statusColor : color,
            transition: "color 300ms",
          }}
        >
          <FlapText text={text} len={COLS[c].len} delay={delay + c * 90} instant={instant} />
        </span>
      ))}
    </div>
  );
});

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
  const pctRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const cbRef = useRef({ onReveal, onComplete });
  useEffect(() => {
    cbRef.current = { onReveal, onComplete };
  }, [onReveal, onComplete]);

  const [stage, setStage] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [rows, setRows] = useState(4);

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
          cbRef.current.onReveal();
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
        setTimeout(() => cbRef.current.onComplete(), hold + dur + 50)
      );
    };

    const t0 = performance.now();
    let raf = 0;
    let prog = 0;
    let lastPct = -1;
    let lastStage = 0;
    let first = true;

    const frame = (t: number) => {
      if (first) {
        first = false;
        setReduced(prefersReduced);
        setNow(new Date());
        const board = boardRef.current;
        if (board) {
          const em = parseFloat(getComputedStyle(board).fontSize) || 16;
          setRows(Math.min(OTHER_FLIGHTS.length, Math.ceil(board.clientHeight / (ROW_EM * em))));
        }
      }
      const elapsed = t - t0;
      const timeP = Math.min(1, elapsed / minMs);
      const target = skip || elapsed > MAX_MS ? 1 : loaded ? timeP : Math.min(timeP, 0.9);
      prog += (target - prog) * (skip ? 0.3 : 0.08);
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
          setStage(s);
        }
      }

      if (prog >= 1) {
        depart();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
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
      className="fixed inset-0 z-[100] select-none overflow-hidden bg-black text-[#ededed]"
    >
      {/* ---------- Full-screen board (backdrop) ---------- */}
      <div
        ref={boardRef}
        aria-hidden="true"
        className="flap-faint absolute inset-x-0 bottom-28 top-28 origin-top overflow-hidden will-change-transform px-[var(--pad)] font-mono [--pad:1.5rem] md:bottom-32 md:top-32 md:[--pad:2.5rem]"
        // The board is sized so its columns exactly span the screen width.
        style={{ fontSize: `min(110px, calc((100vw - 2 * var(--pad)) / ${BOARD_EM}))` }}
      >
        <div className="mb-[0.25em] flex justify-between uppercase text-white/35">
          {COLS.map((c) => (
            <span key={c.label} className="block" style={{ width: `${c.len * CHAR_EM}em` }}>
              <span className="block text-[max(0.3em,9px)] tracking-[0.25em]">{c.label}</span>
            </span>
          ))}
        </div>

        {/* Tiles are identical on every row; the first row's text is a little brighter. */}
        <BoardRow
          cells={["MH026", "PORTFOLIO", status.text]}
          delay={0}
          instant={reduced}
          color="rgba(237, 237, 237, 0.62)"
          statusColor={status.dim}
        />
        {OTHER_FLIGHTS.slice(0, rows).map((f, r) => (
          <BoardRow
            key={f.flight}
            cells={[f.flight, f.dest, f.status]}
            delay={150 + r * 110}
            // Rows deep in the fade are barely visible: show them settled, keeping flips cheap on tall phones.
            instant={reduced || r >= ANIMATED_ROWS}
          />
        ))}

        {/* Fade the bottom rows out (an overlay, not a mask: masks repaint on every flip). */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-transparent to-black" />
      </div>

      {/* ---------- Foreground ---------- */}
      <div ref={fgRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute inset-x-6 top-6 flex items-start justify-between md:inset-x-10 md:top-8">
          <div className="leading-none">
            <div className="text-2xl font-semibold tracking-tight md:text-4xl">Departures</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] opacity-40 md:text-xs">
              Départs<span className="max-sm:hidden"> · YUL Montréal</span>
            </div>
          </div>
          <div className="text-right leading-none">
            <div className="font-mono text-2xl tabular-nums opacity-80 md:text-4xl">{now ? hhmm(now) : ""}</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] opacity-40 md:text-xs">
              Mohammed Huzaifa
            </div>
          </div>
        </div>

        {/* Flight path progress */}
        <div className="absolute inset-x-6 bottom-6 font-mono text-[10px] uppercase tracking-[0.25em] md:inset-x-10 md:bottom-8 md:text-xs">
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
          <p className="mt-3 text-center text-[9px] tracking-[0.3em] opacity-30 md:text-[10px]">
            <span className="md:hidden">tap</span>
            <span className="hidden md:inline">press any key</span> to skip
          </p>
        </div>
      </div>
    </div>
  );
}
