"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { gameBus, INTRO_TIMELINE, onIntroStart, pushBlast } from "@/lib/game-bus";

type Vec2 = {
  x: number;
  y: number;
};

type MeteorSize = "small" | "medium" | "large";

type Meteor = {
  id: number;
  position: Vec2;
  velocity: Vec2;
  radius: number;
  rotation: number;
  rotationSpeed: number;
  size: MeteorSize;
};

type Laser = {
  id: number;
  /** Tip of the bolt. */
  position: Vec2;
  /** Tip on the previous frame; hits are tested along prev → position. */
  prev: Vec2;
  velocity: Vec2;
  angle: number;
  traveled: number;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
};

type Ring = { x: number; y: number; age: number; life: number; radius: number };

const FIRE_COOLDOWN_MS = 180;
const BOLT_SPEED = 950;
const BOLT_TRAIL = 46;
/** Small forgiveness around a meteor's edge. */
const BOLT_HIT_PADDING = 5;
const MUZZLE_FLASH_MS = 80;
const RECOIL_MS = 130;
const RECOIL_PX = 4;
/** Hold fire until the ship has flown into place. */
const SPAWN_FIRE_DELAY_MS = 900;
const MAX_SPARKS = 220;

// ---- Lives, boost and power-ups ----------------------------------------------

const START_LIVES = 3;
const MAX_LIVES = 5;
/** Grace period after losing a life or a shield. */
const INVULNERABLE_S = 2.2;
/** Meteors this close are cleared when the ship is hit, so one mistake isn't two. */
const HIT_CLEAR_RADIUS = 240;
const SHIP_HIT_RADIUS = 14;

const BOOST_MULTIPLIER = 1.9;
const BOOST_DRAIN_S = 1.8;
const BOOST_RECHARGE_S = 3;
/** Once emptied, boost stays off until it has recharged this far. */
const BOOST_RESTART = 0.25;

const RAPID_COOLDOWN_MS = 95;
const SPREAD_ANGLE = 0.17;
const SLOW_FACTOR = 0.45;

/** Every this many points the game steps up a level. */
const POINTS_PER_LEVEL = 25;
const levelOf = (score: number) => Math.floor(score / POINTS_PER_LEVEL) + 1;

/** Each level: meteors come 12% more often, fly 0.1x faster, and arrive in pairs more often. */
function difficultyAt(level: number) {
  const n = level - 1;
  return {
    spawnMs: Math.max(420, 1250 * Math.pow(0.88, n)),
    speed: Math.min(2, 0.9 + n * 0.1),
    extraChance: Math.min(0.9, n * 0.15),
  };
}

const DROP_CHANCE = 0.16;
/** Kills in a row without a drop before one is guaranteed. */
const DROP_PITY = 8;
const DROP_LIFE_S = 10;
const PICKUP_RADIUS = 38;
const MAGNET_RADIUS = 150;

type TimedPower = "rapid" | "spread" | "slow";
type PowerKind = TimedPower | "shield" | "nova" | "life";
type PowerUp = { kind: PowerKind; x: number; y: number; vx: number; vy: number; age: number };
type FloatText = { text: string; x: number; y: number; age: number; life: number; rgb: string; size: number };

const POWERS: Record<PowerKind, { label: string; rgb: string; weight: number; seconds: number }> = {
  shield: { label: "Shield", rgb: "125,211,252", weight: 24, seconds: 0 },
  rapid: { label: "Rapid fire", rgb: "251,191,36", weight: 22, seconds: 8 },
  spread: { label: "Spread shot", rgb: "196,181,253", weight: 22, seconds: 8 },
  slow: { label: "Slow time", rgb: "94,234,212", weight: 14, seconds: 6 },
  nova: { label: "Nova", rgb: "253,164,175", weight: 9, seconds: 0 },
  life: { label: "Extra life", rgb: "74,222,128", weight: 9, seconds: 0 },
};
const POWER_KINDS = Object.keys(POWERS) as PowerKind[];
const TIMED_POWERS: TimedPower[] = ["rapid", "spread", "slow"];

const meteorPoints = (size: MeteorSize) => (size === "small" ? 1 : size === "medium" ? 2 : 3);
const meteorBlast = (size: MeteorSize) => (size === "small" ? 0.6 : size === "medium" ? 0.9 : 1.3);

function rollPower(): PowerKind {
  let roll = Math.random() * POWER_KINDS.reduce((sum, k) => sum + POWERS[k].weight, 0);
  for (const kind of POWER_KINDS) {
    roll -= POWERS[kind].weight;
    if (roll <= 0) return kind;
  }
  return "shield";
}

/** Icon for a power-up, drawn around (0,0) within about ±7px. */
function drawPowerIcon(ctx: CanvasRenderingContext2D, kind: PowerKind) {
  ctx.beginPath();
  switch (kind) {
    case "shield":
      ctx.moveTo(0, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(6, 1);
      ctx.quadraticCurveTo(5, 5, 0, 8);
      ctx.quadraticCurveTo(-5, 5, -6, 1);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      break;
    case "rapid":
      for (const y of [-5, 0, 5]) {
        ctx.moveTo(-5, y + 2);
        ctx.lineTo(0, y - 3);
        ctx.lineTo(5, y + 2);
      }
      break;
    case "spread":
      for (const x of [-6, 0, 6]) {
        ctx.moveTo(0, 7);
        ctx.lineTo(x, x ? -5 : -7);
      }
      break;
    case "slow":
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 0);
      ctx.lineTo(3, 2);
      break;
    case "nova":
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const len = i % 2 ? 5 : 8;
        ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      }
      break;
    case "life":
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      break;
  }
  ctx.stroke();
}

/** Where segment a→b first enters the circle, as 0..1 along the segment, or -1 for a miss. */
function segmentHitsCircle(a: Vec2, b: Vec2, c: Vec2, r: number): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - c.x;
  const fy = a.y - c.y;
  const cc = fx * fx + fy * fy - r * r;
  if (cc <= 0) return 0; // already inside
  const aa = dx * dx + dy * dy;
  if (aa === 0) return -1;
  const bb = fx * dx + fy * dy;
  const disc = bb * bb - aa * cc;
  if (disc < 0) return -1;
  const t = (-bb - Math.sqrt(disc)) / aa;
  return t >= 0 && t <= 1 ? t : -1;
}

type GameStatus = "idle" | "running" | "over";

const SCORE_STORAGE_KEY = "space-shooter-scores"; // array of numbers

function loadStoredScores(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as number[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)
      .sort((a, b) => b - a)
      .slice(0, 3);
  } catch {
    return [];
  }
}

function saveScore(score: number) {
  if (typeof window === "undefined") return;
  const existing = loadStoredScores();
  existing.push(score);
  const deduped = existing
    .sort((a, b) => b - a)
    .slice(0, 3);
  window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(deduped));
}

type SpaceShooterGameProps = {
  onStatusChange?: (status: GameStatus) => void;
};

export function SpaceShooterGame({ onStatusChange }: SpaceShooterGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const gameStatusRef = useRef<GameStatus>("idle");
  const spaceshipRef = useRef<{
    position: Vec2;
    width: number;
    height: number;
    speed: number;
    rotation: number;
    rotationSpeed: number;
  }>({
    position: { x: 0, y: 0 },
    width: 36,
    height: 48,
    speed: 380,
    rotation: 0, // Start facing up
    rotationSpeed: 4.5, // radians per second
  });

  const meteorsRef = useRef<Meteor[]>([]);
  const lasersRef = useRef<Laser[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const floatTextsRef = useRef<FloatText[]>([]);
  const powersRef = useRef<Record<TimedPower, number>>({ rapid: 0, spread: 0, slow: 0 }); // seconds left
  const shieldRef = useRef(false);
  const livesRef = useRef(START_LIVES);
  const invulnerableRef = useRef(0); // seconds left
  const boostRef = useRef({ fuel: 1, active: false, locked: false });
  const killsSinceDropRef = useRef(0);
  const keysRef = useRef<Record<string, boolean>>({});

  const scoreRef = useRef(0);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<GameStatus>("idle");
  const [sessionBestScore, setSessionBestScore] = useState(0);
  const [storedTopScores, setStoredTopScores] = useState<number[]>([]);

  const spawnTimerRef = useRef(0);
  const spawnIntervalRef = useRef(1200);
  const elapsedRef = useRef(0);
  const lastShotTimeRef = useRef(0);
  const idleAnimationRef = useRef<number | null>(null);
  const spawnAnimationStartRef = useRef<number | null>(null);
  const quitGameRef = useRef<(() => void) | null>(null);
  /** When the idle ship's fly-in begins (performance.now ms); null = not yet. */
  const shipIntroAtRef = useRef<number | null>(null);
  const [panelVisible, setPanelVisible] = useState(false);

  // Part of the hero intro: ship flies in, then the Ready/Play panel appears.
  useEffect(() => {
    let panelTimer: ReturnType<typeof setTimeout> | null = null;
    const stop = onIntroStart(() => {
      shipIntroAtRef.current = performance.now() + INTRO_TIMELINE.ship * 1000;
      panelTimer = setTimeout(() => setPanelVisible(true), INTRO_TIMELINE.gamePanel * 1000);
    });
    return () => {
      stop();
      if (panelTimer) clearTimeout(panelTimer);
    };
  }, []);

  // Get initial ship position (above bottom-left menu)
  const getInitialShipPosition = (width: number, height: number): Vec2 => {
    return {
      x: 70, // Left side, above the menu
      y: height - 244, // Just above the bottom-left overlay (which is at bottom-4 = 16px, so ~120px from bottom)
    };
  };

  // Resize canvas to viewport
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = width * window.devicePixelRatio;
      canvas.height = height * window.devicePixelRatio;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
      }

      // Reset ship to initial position if game not started
      const ship = spaceshipRef.current;
      if (gameStatusRef.current === "idle") {
        const initialPos = getInitialShipPosition(width, height);
        ship.position = initialPos;
        ship.rotation = 0; // Always face upwards when idle
      }
    };

    resize();

    // Initialize ship position on mount
    const width = window.innerWidth;
    const height = window.innerHeight;
    const initialPos = getInitialShipPosition(width, height);
    spaceshipRef.current.position = initialPos;
    spaceshipRef.current.rotation = 0;

    // Initial render
    const ctx = canvas.getContext("2d");
    if (ctx) {
      renderIdle(ctx, width, height);
    }

    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // Load stored scores on mount
  useEffect(() => {
    setStoredTopScores(loadStoredScores());
  }, []);

  // Idle animation loop to always show the ship
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const idleLoop = () => {
      if (gameStatusRef.current === "idle" || gameStatusRef.current === "over") {
        const ctx = canvas.getContext("2d");
        if (ctx && gameBus.appLoaded) {
          const rect = canvas.getBoundingClientRect();
          renderIdle(ctx, rect.width, rect.height);
        }
        idleAnimationRef.current = requestAnimationFrame(idleLoop);
      } else {
        idleAnimationRef.current = null;
      }
    };

    if (gameStatusRef.current === "idle" || gameStatusRef.current === "over") {
      idleAnimationRef.current = requestAnimationFrame(idleLoop);
    }

    return () => {
      if (idleAnimationRef.current !== null) {
        cancelAnimationFrame(idleAnimationRef.current);
      }
    };
  }, [status]);

  // Keyboard controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Explore panel open when command palette search input is in the DOM
      const exploreSearchInput = document.querySelector('input[placeholder*="Search pages"]');
      const isExploreOpen = !!exploreSearchInput;
      
      // Handle Escape key to quit game (always works, even if Explore is open)
      if (e.key === "Escape" && gameStatusRef.current === "running") {
        e.preventDefault();
        quitGameRef.current?.();
        return;
      }
      
      // Only prevent default and handle game controls if Explore is not open
      if (!isExploreOpen && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Space", "w", "a", "s", "d", "q", "e"].includes(e.key)) {
        e.preventDefault();
      }
      
      if (!isExploreOpen) {
        keysRef.current[e.key.toLowerCase()] = true;

        if (e.key === " " || e.code === "Space") {
          handleShoot();
        }

        // Don't start game if Explore is open
        if ((gameStatusRef.current === "idle" || gameStatusRef.current === "over") && (e.key === "Enter" || e.code === "Space" || e.key.toLowerCase() === "w" || e.key.toLowerCase() === "a" || e.key.toLowerCase() === "s" || e.key.toLowerCase() === "d" || e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key.toLowerCase() === "q" || e.key.toLowerCase() === "e")) {
          startGame();
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    // A keyup is never delivered once the window loses focus: release everything.
    const releaseAll = () => {
      keysRef.current = {};
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("blur", releaseAll);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const resetGameState = () => {
    scoreRef.current = 0;
    setScore(0);
    meteorsRef.current = [];
    lasersRef.current = [];
    sparksRef.current = [];
    ringsRef.current = [];
    powerUpsRef.current = [];
    floatTextsRef.current = [];
    powersRef.current = { rapid: 0, spread: 0, slow: 0 };
    shieldRef.current = false;
    livesRef.current = START_LIVES;
    invulnerableRef.current = 0;
    boostRef.current = { fuel: 1, active: false, locked: false };
    killsSinceDropRef.current = 0;
    spawnTimerRef.current = 0;
    spawnIntervalRef.current = 1000;
    elapsedRef.current = 0;
    lastShotTimeRef.current = 0;
    lastTimeRef.current = null;
    spawnAnimationStartRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const initialPos = getInitialShipPosition(width, height);
      spaceshipRef.current.position = initialPos;
      spaceshipRef.current.rotation = 0; // Face upwards
    }
  };

  const startGame = () => {
    resetGameState();
    shipIntroAtRef.current = 0; // skip any pending fly-in
    setPanelVisible(true);

    // Set ship to bottom center and start game immediately
    const canvas = canvasRef.current;
    if (canvas) {
      const width = window.innerWidth;
      const height = window.innerHeight;

      const ship = spaceshipRef.current;
      ship.position.x = width / 2;
      ship.position.y = height - 120; // Starting position - a bit higher
    }

    // Start spawn animation
    spawnAnimationStartRef.current = performance.now();

    gameStatusRef.current = "running";
    gameBus.status = "running";
    setStatus("running");
    onStatusChange?.("running");
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
    }
    animationRef.current = requestAnimationFrame(loop);
  };

  const endGame = () => {
    gameStatusRef.current = "over";
    gameBus.status = "over";
    // Ship goes down: blow the hero particles apart from the crash site.
    const crash = spaceshipRef.current.position;
    pushBlast(crash.x, crash.y, 2.2);
    gameBus.lasers = [];
    gameBus.meteors = [];
    gameBus.ship = null;
    setStatus("over");
    onStatusChange?.("over");
    const final = scoreRef.current;
    saveScore(final);
    // Update session best score if this score is higher
    setSessionBestScore((prev) => Math.max(prev, final));
    setStoredTopScores(loadStoredScores());
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    // Reset ship to initial position (above bottom-left menu)
    const canvas = canvasRef.current;
    if (canvas) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const initialPos = getInitialShipPosition(width, height);
      spaceshipRef.current.position = initialPos;
      spaceshipRef.current.rotation = 0; // Face upwards

      // Restart idle animation
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const rect = canvas.getBoundingClientRect();
        renderIdle(ctx, rect.width, rect.height);
      }
    }
  };

  const quitGame = useCallback(() => {
    if (gameStatusRef.current !== "running") return;
    // endGame saves the score.
    endGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update ref whenever quitGame changes
  useEffect(() => {
    quitGameRef.current = quitGame;
  }, [quitGame]);

  const handleShoot = () => {
    if (gameStatusRef.current !== "running") return;
    const now = performance.now();
    const cooldown = powersRef.current.rapid > 0 ? RAPID_COOLDOWN_MS : FIRE_COOLDOWN_MS;
    if (now - lastShotTimeRef.current < cooldown) return;
    const spawnAt = spawnAnimationStartRef.current;
    if (spawnAt !== null && now - spawnAt < SPAWN_FIRE_DELAY_MS) return;
    lastShotTimeRef.current = now;

    const ship = spaceshipRef.current;
    const cos = Math.cos(ship.rotation);
    const sin = Math.sin(ship.rotation);

    const fire = (m: Vec2, angle: number) => {
      const x = ship.position.x + m.x * cos - m.y * sin;
      const y = ship.position.y + m.x * sin + m.y * cos;
      lasersRef.current.push({
        id: now + Math.random(),
        position: { x, y },
        prev: { x, y },
        velocity: { x: Math.sin(angle) * BOLT_SPEED, y: -Math.cos(angle) * BOLT_SPEED },
        angle,
        traveled: 0,
      });
    };

    // Twin bolts leave from just ahead of the hull on either side of the nose.
    for (const side of [-1, 1]) {
      fire(muzzleOffset(side), ship.rotation);
      if (powersRef.current.spread > 0) fire(muzzleOffset(side), ship.rotation + side * SPREAD_ANGLE);
    }
  };

  /** Muzzle position in the ship's own (unrotated) space. */
  const muzzleOffset = (side: number): Vec2 => {
    const ship = spaceshipRef.current;
    return { x: side * ship.width * 0.25, y: -ship.height * 0.28 };
  };

  const addSpark = (x: number, y: number, angle: number, speed: number, life: number, size: number) => {
    if (sparksRef.current.length >= MAX_SPARKS) sparksRef.current.shift();
    sparksRef.current.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life, size });
  };

  /** Sparks kick back from the point a bolt hit. */
  const spawnHitSparks = (hit: Vec2, boltAngle: number) => {
    const back = boltAngle + Math.PI / 2; // canvas angle pointing back along the bolt
    for (let i = 0; i < 8; i++) {
      addSpark(hit.x, hit.y, back + (Math.random() - 0.5) * 1.6, 160 + Math.random() * 260, 0.18 + Math.random() * 0.2, 1.4);
    }
  };

  const addFloatText = (text: string, x: number, y: number, rgb: string, size = 14, life = 1.1) => {
    // Keep it clear of the screen edges.
    const pad = 70;
    floatTextsRef.current.push({
      text,
      x: Math.max(pad, Math.min(window.innerWidth - pad, x)),
      y: Math.max(40, y),
      age: 0,
      life,
      rgb,
      size,
    });
  };

  const maybeDrop = (meteor: Meteor) => {
    killsSinceDropRef.current += 1;
    if (killsSinceDropRef.current < DROP_PITY && Math.random() > DROP_CHANCE) return;
    killsSinceDropRef.current = 0;
    let kind = rollPower();
    if (kind === "life" && livesRef.current >= MAX_LIVES) kind = "shield";
    const edge = 50;
    powerUpsRef.current.push({
      kind,
      x: Math.max(edge, Math.min(window.innerWidth - edge, meteor.position.x)),
      y: Math.max(edge, Math.min(window.innerHeight - edge, meteor.position.y)),
      vx: meteor.velocity.x * 0.15,
      vy: meteor.velocity.y * 0.15,
      age: 0,
    });
  };

  /** Blows a meteor up and returns its points. The caller removes it from the list. */
  const explodeMeteor = (meteor: Meteor): number => {
    spawnDebris(meteor);
    pushBlast(meteor.position.x, meteor.position.y, meteorBlast(meteor.size));
    return meteorPoints(meteor.size);
  };

  const addScore = (points: number) => {
    if (points <= 0) return;
    const before = levelOf(scoreRef.current);
    scoreRef.current += points;
    setScore(scoreRef.current);
    const level = levelOf(scoreRef.current);
    if (level > before) {
      addFloatText(`Level ${level}`, window.innerWidth / 2, window.innerHeight * 0.36, "255,255,255", 40, 1.8);
    }
  };

  const collect = (power: PowerUp) => {
    const { label, rgb, seconds } = POWERS[power.kind];
    addFloatText(label, power.x, power.y - 24, rgb);
    ringsRef.current.push({ x: power.x, y: power.y, age: 0, life: 0.4, radius: 48 });
    switch (power.kind) {
      case "shield":
        shieldRef.current = true;
        break;
      case "life":
        livesRef.current = Math.min(MAX_LIVES, livesRef.current + 1);
        break;
      case "nova": {
        let points = 0;
        for (const meteor of meteorsRef.current) points += explodeMeteor(meteor);
        meteorsRef.current = [];
        addScore(points);
        ringsRef.current.push({ x: power.x, y: power.y, age: 0, life: 0.7, radius: 620 });
        break;
      }
      default:
        powersRef.current[power.kind] = seconds;
    }
  };

  /** The ship touched a meteor: spend the shield or a life, or end the game. */
  const takeHit = () => {
    const { x, y } = spaceshipRef.current.position;
    if (!shieldRef.current && livesRef.current <= 1) {
      livesRef.current = 0;
      endGame();
      return;
    }
    if (shieldRef.current) {
      shieldRef.current = false;
      addFloatText("Shield down", x, y - 44, POWERS.shield.rgb);
    } else {
      livesRef.current -= 1;
      addFloatText(livesRef.current === 1 ? "Last life" : `${livesRef.current} lives left`, x, y - 44, "253,164,175");
    }
    invulnerableRef.current = INVULNERABLE_S;
    // Clear some room. No points or drops for these.
    meteorsRef.current = meteorsRef.current.filter((meteor) => {
      if (Math.hypot(meteor.position.x - x, meteor.position.y - y) > HIT_CLEAR_RADIUS + meteor.radius) return true;
      explodeMeteor(meteor);
      return false;
    });
    ringsRef.current.push({ x, y, age: 0, life: 0.6, radius: HIT_CLEAR_RADIUS });
  };

  /** Debris and a ring burst from a destroyed meteor. */
  const spawnDebris = (meteor: Meteor) => {
    const debris = meteor.size === "small" ? 10 : meteor.size === "medium" ? 16 : 24;
    for (let i = 0; i < debris; i++) {
      const a = (i / debris) * Math.PI * 2 + Math.random() * 0.4;
      const d = meteor.radius * 0.5 * Math.random();
      addSpark(
        meteor.position.x + Math.cos(a) * d,
        meteor.position.y + Math.sin(a) * d,
        a,
        60 + Math.random() * 200,
        0.35 + Math.random() * 0.35,
        1.2 + Math.random() * 1.4,
      );
    }
    ringsRef.current.push({ ...meteor.position, age: 0, life: 0.38, radius: meteor.radius * 2.1 });
  };

  const loop = (timestamp: number) => {
    if (gameStatusRef.current !== "running") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (lastTimeRef.current === null) {
      lastTimeRef.current = timestamp;
    }
    // Capped so a stall (or a hidden tab) can't jump meteors across the screen.
    const delta = Math.min(0.1, (timestamp - lastTimeRef.current) / 1000);
    lastTimeRef.current = timestamp;
    elapsedRef.current += timestamp === 0 ? 0 : timestamp ? timestamp - (timestamp - delta * 1000) : 0;

    updateGame(delta, rect.width, rect.height);
    if (gameStatusRef.current === "running") {
      gameBus.lasers = lasersRef.current;
      gameBus.meteors = meteorsRef.current;
      const ship = spaceshipRef.current;
      gameBus.ship = { position: ship.position, radius: Math.max(ship.width, ship.height) / 2 };
    }
    renderGame(ctx, rect.width, rect.height);

    animationRef.current = requestAnimationFrame(loop);
  };

  const updateGame = (delta: number, width: number, height: number) => {
    const ship = spaceshipRef.current;
    const keys = keysRef.current;

    // Rotation controls: Q/E or Left/Right arrows rotate the ship
    if (keys["q"] || keys["arrowleft"]) {
      ship.rotation -= ship.rotationSpeed * delta;
    }
    if (keys["e"] || keys["arrowright"]) {
      ship.rotation += ship.rotationSpeed * delta;
    }

    // Movement relative to ship rotation (360-degree movement)
    let forward = 0;
    let strafe = 0;
    
    // W/ArrowUp = forward, S/ArrowDown = backward
    if (keys["w"] || keys["arrowup"]) forward += 1;
    if (keys["s"] || keys["arrowdown"]) forward -= 1;
    
    // A/D = strafe left/right relative to ship rotation
    if (keys["a"]) strafe -= 1;
    if (keys["d"]) strafe += 1;

    // Calculate movement direction relative to ship rotation
    const cos = Math.cos(ship.rotation);
    const sin = Math.sin(ship.rotation);
    
    // Boost: Shift burns fuel for extra speed, straight ahead if no direction is held.
    const boost = boostRef.current;
    if (boost.locked && boost.fuel >= BOOST_RESTART) boost.locked = false;
    boost.active = !!keys["shift"] && !boost.locked && boost.fuel > 0;
    if (boost.active) {
      boost.fuel = Math.max(0, boost.fuel - delta / BOOST_DRAIN_S);
      if (boost.fuel === 0) boost.locked = true;
      if (forward === 0 && strafe === 0) forward = 1;
    } else {
      boost.fuel = Math.min(1, boost.fuel + delta / BOOST_RECHARGE_S);
    }
    const speed = ship.speed * (boost.active ? BOOST_MULTIPLIER : 1);

    const moveX = (forward * sin + strafe * cos) * speed * delta;
    const moveY = (-forward * cos + strafe * sin) * speed * delta;

    ship.position.x += moveX;
    ship.position.y += moveY;

    ship.position.x = Math.max(ship.width / 2, Math.min(width - ship.width / 2, ship.position.x));
    ship.position.y = Math.max(ship.height / 2, Math.min(height - ship.height / 2, ship.position.y));

    if (boost.active) {
      const back = ship.rotation + Math.PI / 2;
      const tail = ship.height * 0.5;
      addSpark(
        ship.position.x + Math.cos(back) * tail,
        ship.position.y + Math.sin(back) * tail,
        back + (Math.random() - 0.5) * 0.7,
        180 + Math.random() * 160,
        0.25 + Math.random() * 0.2,
        1.6,
      );
    }

    // Timers
    invulnerableRef.current = Math.max(0, invulnerableRef.current - delta);
    const powers = powersRef.current;
    for (const kind of TIMED_POWERS) powers[kind] = Math.max(0, powers[kind] - delta);
    const meteorDelta = powers.slow > 0 ? delta * SLOW_FACTOR : delta;

    // Hold to fire. Driven by the game loop, so it doesn't depend on keyboard repeat and keeps
    // going while other keys are pressed.
    if (keys[" "]) handleShoot();

    // Difficulty scaling
    const difficulty = difficultyAt(levelOf(scoreRef.current));
    spawnIntervalRef.current = difficulty.spawnMs;

    // Spawn meteors
    spawnTimerRef.current += meteorDelta * 1000;
    if (spawnTimerRef.current >= spawnIntervalRef.current) {
      spawnTimerRef.current = 0;
      const toSpawn = Math.random() < difficulty.extraChance ? 2 : 1;
      for (let i = 0; i < toSpawn; i++) {
        meteorsRef.current.push(createMeteor(width, height, difficulty.speed));
      }
    }

    // Update meteors
    meteorsRef.current = meteorsRef.current
      .map((meteor) => ({
        ...meteor,
        position: {
          x: meteor.position.x + meteor.velocity.x * meteorDelta,
          y: meteor.position.y + meteor.velocity.y * meteorDelta,
        },
        rotation: meteor.rotation + meteor.rotationSpeed * meteorDelta,
      }))
      .filter(
        (m) =>
          m.position.x + m.radius > -100 &&
          m.position.x - m.radius < width + 100 &&
          m.position.y + m.radius > -100 &&
          m.position.y - m.radius < height + 100,
      );

    // Update bolts
    for (const laser of lasersRef.current) {
      laser.prev = laser.position;
      laser.position = {
        x: laser.position.x + laser.velocity.x * delta,
        y: laser.position.y + laser.velocity.y * delta,
      };
      laser.traveled += BOLT_SPEED * delta;
    }

    // Collisions: each bolt is swept along the path it covered this frame and stops at the
    // first meteor on it, whatever direction it was fired in.
    const destroyed = new Set<number>();
    let destroyedThisFrame = 0;

    lasersRef.current = lasersRef.current.filter((laser) => {
      let target: Meteor | null = null;
      let bestT = Infinity;
      for (const meteor of meteorsRef.current) {
        if (destroyed.has(meteor.id)) continue;
        const t = segmentHitsCircle(laser.prev, laser.position, meteor.position, meteor.radius + BOLT_HIT_PADDING);
        if (t >= 0 && t < bestT) {
          bestT = t;
          target = meteor;
        }
      }
      if (target) {
        destroyed.add(target.id);
        const hit = {
          x: laser.prev.x + (laser.position.x - laser.prev.x) * bestT,
          y: laser.prev.y + (laser.position.y - laser.prev.y) * bestT,
        };
        spawnHitSparks(hit, laser.angle);
        destroyedThisFrame += explodeMeteor(target);
        maybeDrop(target);
        return false;
      }
      const { x, y } = laser.position;
      const margin = BOLT_TRAIL;
      return x >= -margin && x <= width + margin && y >= -margin && y <= height + margin;
    });

    const newMeteors = meteorsRef.current.filter((m) => !destroyed.has(m.id));

    // Hit effects
    const drag = Math.exp(-3.2 * delta);
    sparksRef.current = sparksRef.current.filter((sp) => {
      sp.age += delta;
      sp.x += sp.vx * delta;
      sp.y += sp.vy * delta;
      sp.vx *= drag;
      sp.vy *= drag;
      return sp.age < sp.life;
    });
    ringsRef.current = ringsRef.current.filter((ring) => (ring.age += delta) < ring.life);

    floatTextsRef.current = floatTextsRef.current.filter((f) => (f.age += delta) < f.life);

    meteorsRef.current = newMeteors;
    addScore(destroyedThisFrame);

    // Power-ups drift, get pulled in when the ship is near, and expire.
    const collected: PowerUp[] = [];
    powerUpsRef.current = powerUpsRef.current.filter((power) => {
      power.age += delta;
      const dx = ship.position.x - power.x;
      const dy = ship.position.y - power.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < PICKUP_RADIUS) {
        collected.push(power);
        return false;
      }
      if (dist < MAGNET_RADIUS) {
        const pull = 420 * (1 - dist / MAGNET_RADIUS) + 80;
        power.x += (dx / dist) * pull * delta;
        power.y += (dy / dist) * pull * delta;
      }
      power.x = Math.max(30, Math.min(width - 30, power.x + power.vx * delta));
      power.y = Math.max(30, Math.min(height - 30, power.y + power.vy * delta));
      return power.age < DROP_LIFE_S;
    });
    collected.forEach(collect);

    // Ship vs meteor collision
    if (invulnerableRef.current <= 0) {
      const crashed = meteorsRef.current.some(
        (m) =>
          Math.hypot(m.position.x - ship.position.x, m.position.y - ship.position.y) <=
          m.radius * 0.9 + (shieldRef.current ? ship.height * 0.6 : SHIP_HIT_RADIUS),
      );
      if (crashed) takeHit();
    }
  };

  /** Lives, boost fuel and running power-ups, under the score. */
  const renderHud = (ctx: CanvasRenderingContext2D, width: number) => {
    const right = width - 20;
    ctx.save();
    ctx.lineWidth = 1.4;

    // Lives as small ships
    for (let i = 0; i < livesRef.current; i++) {
      const x = right - 6 - i * 20;
      ctx.beginPath();
      ctx.moveTo(x, 70);
      ctx.lineTo(x - 6, 85);
      ctx.lineTo(x, 81);
      ctx.lineTo(x + 6, 85);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "500 12px system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`Level ${levelOf(scoreRef.current)}`, right - livesRef.current * 20 - 8, 78);

    const bar = (y: number, label: string, value: number, color: string) => {
      const w = 96;
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(right - w, y, w, 4);
      ctx.fillStyle = color;
      ctx.fillRect(right - w, y, w * value, 4);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "500 12px system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(label, right - w - 10, y + 2);
    };

    const boost = boostRef.current;
    bar(104, "Boost", boost.fuel, boost.locked ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.95)");
    let y = 124;
    for (const kind of TIMED_POWERS) {
      const left = powersRef.current[kind];
      if (left <= 0) continue;
      bar(y, POWERS[kind].label, left / POWERS[kind].seconds, `rgb(${POWERS[kind].rgb})`);
      y += 20;
    }
    ctx.restore();
  };

  const renderIdle = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);

    const ship = spaceshipRef.current;
    
    // Subtle up and down floating animation
    const floatOffset = Math.sin(performance.now() * 0.001) * 8; // Slow, subtle movement

    // Intro fly-in: rise from below the viewport, decelerating into the hover spot.
    const introAt = shipIntroAtRef.current;
    const introP = introAt === null ? 0 : Math.min(1, Math.max(0, (performance.now() - introAt) / 1100));
    const introE = 1 - Math.pow(1 - introP, 4);
    const introOffset = (1 - introE) * 260;

    ctx.save();
    ctx.globalAlpha = Math.min(1, introE * 1.6);
    ctx.translate(ship.position.x, ship.position.y + floatOffset + introOffset);
    ctx.rotate(ship.rotation);
    
    // Boosters/thrust effect (always on in idle state)
    const flameHeight = ship.height * 0.6;
    const flicker = Math.sin(performance.now() * 0.025) * 3;
    const gradient = ctx.createLinearGradient(0, ship.height / 2, 0, ship.height / 2 + flameHeight);
    gradient.addColorStop(0, "rgba(255,255,255,0.8)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.5)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-ship.width * 0.3, ship.height * 0.3);
    ctx.lineTo(0, ship.height * 0.5 + flameHeight + flicker);
    ctx.lineTo(ship.width * 0.3, ship.height * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.5;
    ctx.fillStyle = "rgba(255,255,255,0.14)";

    ctx.beginPath();
    ctx.moveTo(0, -ship.height * 0.6);
    ctx.lineTo(-ship.width * 0.45, ship.height * 0.4);
    ctx.lineTo(0, ship.height * 0.15);
    ctx.lineTo(ship.width * 0.45, ship.height * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -ship.height * 0.2, ship.width * 0.2, ship.height * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-ship.width * 0.55, ship.height * 0.25);
    ctx.lineTo(-ship.width * 0.9, ship.height * 0.65);
    ctx.lineTo(-ship.width * 0.3, ship.height * 0.4);
    ctx.closePath();
    ctx.moveTo(ship.width * 0.55, ship.height * 0.25);
    ctx.lineTo(ship.width * 0.9, ship.height * 0.65);
    ctx.lineTo(ship.width * 0.3, ship.height * 0.4);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();

    // Score - top right (aligned with nav header)
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "500 18px system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(`Score: ${scoreRef.current}`, width - 20, 40);
  };

  const renderGame = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    // Clear with transparent background
    ctx.clearRect(0, 0, width, height);

    // No background fill - transparent so hero section shows through

    // Bolts: a glowing tapered tracer pointing where it was fired. Gradients are in the bolt's
    // own space (tip at 0, tail at +y), so one pair serves every bolt.
    const trailFill = ctx.createLinearGradient(0, 0, 0, BOLT_TRAIL);
    trailFill.addColorStop(0, "rgba(190,220,255,0.75)");
    trailFill.addColorStop(0.35, "rgba(150,195,255,0.28)");
    trailFill.addColorStop(1, "rgba(150,195,255,0)");
    const glowFill = ctx.createRadialGradient(0, 6, 0, 0, 6, 16);
    glowFill.addColorStop(0, "rgba(180,215,255,0.32)");
    glowFill.addColorStop(0.5, "rgba(180,215,255,0.08)");
    glowFill.addColorStop(1, "rgba(180,215,255,0)");
    for (const laser of lasersRef.current) {
      // The trail grows out of the muzzle instead of appearing behind it.
      const trail = Math.min(BOLT_TRAIL, laser.traveled);
      const core = Math.min(15, Math.max(5, trail));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(laser.position.x, laser.position.y);
      ctx.rotate(laser.angle);
      ctx.fillStyle = glowFill;
      ctx.fillRect(-16, -10, 32, 32);
      ctx.fillStyle = trailFill;
      ctx.beginPath();
      ctx.moveTo(-2.6, 4);
      ctx.quadraticCurveTo(0, -4, 2.6, 4);
      ctx.lineTo(0, Math.max(4, trail));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, core);
      ctx.stroke();
      ctx.restore();
    }

    // Meteors
    for (const meteor of meteorsRef.current) {
      ctx.save();
      ctx.translate(meteor.position.x, meteor.position.y);
      ctx.rotate(meteor.rotation);

      const gradient = ctx.createRadialGradient(0, 0, meteor.radius * 0.1, 0, 0, meteor.radius);
      gradient.addColorStop(0, "rgba(255,255,255,0.9)");
      gradient.addColorStop(0.4, "rgba(255,255,255,0.75)");
      gradient.addColorStop(1, "rgba(255,255,255,0.2)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const radius = meteor.radius * (0.8 + Math.sin(i * 1.7) * 0.12);
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }

    // Power-ups
    for (const power of powerUpsRef.current) {
      const { rgb } = POWERS[power.kind];
      const left = DROP_LIFE_S - power.age;
      // Blink before expiring.
      const alpha = left < 2.5 && Math.sin(power.age * 14) < 0 ? 0.3 : 1;
      ctx.save();
      ctx.translate(power.x, power.y + Math.sin(power.age * 3) * 3);
      const pop = Math.min(1, power.age / 0.25);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 34);
      halo.addColorStop(0, `rgba(${rgb},0.32)`);
      halo.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(-34, -34, 68, 68);
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.strokeStyle = `rgb(${rgb})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawPowerIcon(ctx, power.kind);
      ctx.restore();
    }

    // Hit effects
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const ring of ringsRef.current) {
      const p = ring.age / ring.life;
      ctx.strokeStyle = `rgba(200,225,255,${(1 - p) * 0.6})`;
      ctx.lineWidth = 2 * (1 - p) + 0.4;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1 - Math.pow(1 - p, 3)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineCap = "round";
    for (const sp of sparksRef.current) {
      const p = sp.age / sp.life;
      ctx.strokeStyle = `rgba(235,244,255,${1 - p})`;
      ctx.lineWidth = sp.size * (1 - p * 0.6);
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - sp.vx * 0.03, sp.y - sp.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();

    // Spaceship
    const ship = spaceshipRef.current;
    const sinceShot = performance.now() - lastShotTimeRef.current;
    
    // Spawn animation
    let spawnScale = 1;
    let spawnAlpha = 1;
    let spawnOffsetY = 0;
    let isSpawning = false;
    const spawnDuration = 1200; // milliseconds - slower animation
    
    if (spawnAnimationStartRef.current !== null) {
      const elapsed = performance.now() - spawnAnimationStartRef.current;
      if (elapsed < spawnDuration) {
        isSpawning = true;
        const progress = elapsed / spawnDuration;
        // Ease in-out for smoother animation
        const eased = progress < 0.5 
          ? 2 * progress * progress 
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        spawnScale = 0.4 + (1 - 0.4) * eased;
        spawnAlpha = eased;
        spawnOffsetY = (1 - eased) * 150; // Start from well below screen and move up to position
      } else {
        spawnAnimationStartRef.current = null; // Animation complete
      }
    }
    
    ctx.save();
    ctx.translate(ship.position.x, ship.position.y + spawnOffsetY);
    ctx.scale(spawnScale, spawnScale);
    ctx.rotate(ship.rotation);
    // Blink while invulnerable (slow enough not to strobe).
    const blink = invulnerableRef.current > 0 && Math.sin(invulnerableRef.current * 16) < 0;
    ctx.globalAlpha = spawnAlpha * (blink ? 0.35 : 1);
    // Recoil: the hull kicks back along its own axis (visual only).
    if (sinceShot < RECOIL_MS) ctx.translate(0, RECOIL_PX * Math.pow(1 - sinceShot / RECOIL_MS, 2));

    const keys = keysRef.current;
    const isMovingForward = keys["w"] || keys["arrowup"];
    const isMovingBackward = keys["s"] || keys["arrowdown"];
    const isMoving = isMovingForward || isMovingBackward || keys["a"] || keys["d"];

    // Thrust (behind ship when moving forward or during spawn animation)
    const boosting = boostRef.current.active;
    if (isMovingForward || isSpawning || boosting) {
      const flameHeight = ship.height * (boosting ? 1.3 : 0.7);
      const flicker = Math.sin(performance.now() * 0.02) * 4;
      const gradient = ctx.createLinearGradient(0, ship.height / 2, 0, ship.height / 2 + flameHeight);
      gradient.addColorStop(0, "rgba(255,255,255,0.9)");
      gradient.addColorStop(0.4, boosting ? "rgba(150,200,255,0.7)" : "rgba(255,255,255,0.6)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-ship.width * 0.3, ship.height * 0.3);
      ctx.lineTo(0, ship.height * 0.5 + flameHeight + flicker);
      ctx.lineTo(ship.width * 0.3, ship.height * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Body
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.5;
    ctx.fillStyle = "rgba(255,255,255,0.14)";

    ctx.beginPath();
    ctx.moveTo(0, -ship.height * 0.6);
    ctx.lineTo(-ship.width * 0.45, ship.height * 0.4);
    ctx.lineTo(0, ship.height * 0.15);
    ctx.lineTo(ship.width * 0.45, ship.height * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    ctx.beginPath();
    ctx.ellipse(0, -ship.height * 0.2, ship.width * 0.2, ship.height * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fill();

    // Fins
    ctx.beginPath();
    ctx.moveTo(-ship.width * 0.55, ship.height * 0.25);
    ctx.lineTo(-ship.width * 0.9, ship.height * 0.65);
    ctx.lineTo(-ship.width * 0.3, ship.height * 0.4);
    ctx.closePath();
    ctx.moveTo(ship.width * 0.55, ship.height * 0.25);
    ctx.lineTo(ship.width * 0.9, ship.height * 0.65);
    ctx.lineTo(ship.width * 0.3, ship.height * 0.4);
    ctx.closePath();
    ctx.stroke();

    // Muzzle flash
    if (sinceShot < MUZZLE_FLASH_MS) {
      const f = 1 - sinceShot / MUZZLE_FLASH_MS;
      ctx.globalCompositeOperation = "lighter";
      for (const side of [-1, 1]) {
        const m = muzzleOffset(side);
        const flash = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 13);
        flash.addColorStop(0, `rgba(255,255,255,${0.9 * f})`);
        flash.addColorStop(0.4, `rgba(180,215,255,${0.4 * f})`);
        flash.addColorStop(1, "rgba(180,215,255,0)");
        ctx.fillStyle = flash;
        ctx.fillRect(m.x - 13, m.y - 13, 26, 26);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // Shield bubble
    if (shieldRef.current) {
      const radius = ship.height * 0.85;
      const pulse = 0.5 + Math.sin(performance.now() * 0.004) * 0.12;
      const bubble = ctx.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius);
      bubble.addColorStop(0, `rgba(${POWERS.shield.rgb},0)`);
      bubble.addColorStop(1, `rgba(${POWERS.shield.rgb},0.22)`);
      ctx.fillStyle = bubble;
      ctx.strokeStyle = `rgba(${POWERS.shield.rgb},${pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.globalAlpha = 1; // Reset alpha
    ctx.restore();

    for (const f of floatTextsRef.current) {
      const p = f.age / f.life;
      ctx.fillStyle = `rgba(${f.rgb},${1 - p * p})`;
      ctx.font = `600 ${f.size}px system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(f.text, f.x, f.y - p * 26);
    }

    renderHud(ctx, width);

    // Score - top right (aligned with nav header)
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.font = "500 18px system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(`Score: ${scoreRef.current}`, width - 20, 40);
  };

  // Clean up animation on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
      gameBus.status = "idle";
      gameBus.lasers = [];
      gameBus.meteors = [];
    gameBus.ship = null;
    };
  }, []);

  const createMeteor = (width: number, height: number, speedFactor: number): Meteor => {
    const sizeRoll = Math.random();
    let size: MeteorSize = "medium";
    if (sizeRoll < 0.5) size = "small";
    else if (sizeRoll > 0.8) size = "large";

    const radius =
      size === "small" ? 14 + Math.random() * 6 : size === "medium" ? 24 + Math.random() * 10 : 36 + Math.random() * 14;

    // Spawn just off a random edge, retrying a few times so nothing appears right next to the ship.
    const shipPos = spaceshipRef.current.position;
    let x = 0;
    let y = 0;
    const margin = 60;
    for (let attempt = 0; attempt < 6; attempt++) {
      const edge = Math.floor(Math.random() * 4); // 0 top, 1 right, 2 bottom, 3 left
      if (edge === 0) {
        x = Math.random() * width;
        y = -margin;
      } else if (edge === 1) {
        x = width + margin;
        y = Math.random() * height;
      } else if (edge === 2) {
        x = Math.random() * width;
        y = height + margin;
      } else {
        x = -margin;
        y = Math.random() * height;
      }
      if (Math.hypot(shipPos.x - x, shipPos.y - y) > 360) break;
    }

    // Aim near the ship rather than dead on it, so some meteors pass by.
    const wobble = 260;
    let dirX = shipPos.x + (Math.random() - 0.5) * wobble - x;
    let dirY = shipPos.y + (Math.random() - 0.5) * wobble - y;
    const len = Math.hypot(dirX, dirY) || 1;
    dirX /= len;
    dirY /= len;

    const baseSpeed =
      size === "small" ? 210 + Math.random() * 80 : size === "medium" ? 160 + Math.random() * 60 : 120 + Math.random() * 40;
    const speed = baseSpeed * speedFactor;

    const rotationSpeed = (Math.random() * 2 - 1) * (size === "small" ? 3 : size === "medium" ? 2 : 1.4);

    return {
      id: performance.now() + Math.random(),
      position: { x, y },
      velocity: {
        x: dirX * speed,
        y: dirY * speed,
      },
      radius,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed,
      size,
    };
  };

  const canStart = status === "idle" || status === "over";

  return (
    <div className={`fixed inset-0 pointer-events-none ${status === "running" ? "z-20" : "z-0"}`}>
      <div className="relative h-full w-full">
        <canvas ref={canvasRef} className={`h-full w-full ${status === "running" ? "pointer-events-auto" : "pointer-events-none"}`} />

        {status === "running" && (
          <div className="pointer-events-auto absolute inset-0">
            <div className="absolute bottom-4 left-4">
              <button
                type="button"
                onClick={quitGame}
                className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.25em] text-white/90 transition hover:bg-white/20 hover:border-white/50 hover:text-white sm:px-6 sm:py-2.5"
              >
                Quit Game (Esc)
              </button>
            </div>
          </div>
        )}

        {status !== "running" && (
          <div className="pointer-events-none absolute inset-0">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={panelVisible ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto absolute bottom-4 left-4 flex flex-col gap-3 px-4 text-left text-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/50">
                {status === "idle" ? "Ready" : "Game Over"}
              </p>
              <p className="text-xs text-white/80 sm:text-base">
              Best Score: <span className="font-semibold tabular-nums">{sessionBestScore}</span>
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex items-center justify-center rounded-full border border-white bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.25em] text-white transition hover:bg-white/20 hover:border-white sm:px-8 sm:py-2.5 w-fit"
                >
                  Play
                </button>
              </div>
              <p className="text-[10px] text-white/50 sm:text-xs max-w-xs">
                <span className="font-semibold">Q/E</span> or <span className="font-semibold">←/→</span> to rotate, <span className="font-semibold">W/A/S/D</span> or <span className="font-semibold">Arrow keys</span> to move, hold <span className="font-semibold">Space</span> to shoot, <span className="font-semibold">Shift</span> to boost. Shoot meteors to drop power-ups.
              </p>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}


