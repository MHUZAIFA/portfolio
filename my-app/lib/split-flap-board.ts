/**
 * Split-flap board drawn on one canvas.
 *
 * Flips are a function of time rather than of ticks or React renders, so they stay smooth at any
 * frame rate, and only tiles that are mid-flip are redrawn. Each character is pre-rendered once
 * as a whole tile; a flip is two half-tile copies plus one vertically squashed leaf.
 */

const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-.";
/** At most this many flips per change. */
const MAX_STEPS = 8;
/** Average time per flip; a tile eases out as it reaches its letter. */
const FLIP_MS = 140;
const CHAR_STAGGER_MS = 34;
const COL_STAGGER_MS = 90;
const ROW_STAGGER_MS = 110;

// Geometry, in em.
const TILE_W = 0.74;
const TILE_H = 1.35;
const PITCH = 0.78;
const GLYPH = 1.15;
const MAX_EM = 110;

const DIM = "rgba(237, 237, 237, 0.22)";
const LIT = "rgba(237, 237, 237, 0.62)";

export type Flight = { flight: string; dest: string; status: string };

type Face = { ch: string; color: string };
type Tile = {
  x: number;
  y: number;
  /** Faces the tile flips through; it rests on the last one. */
  seq: Face[];
  start: number;
  dur: number;
  /** Position in `seq` when this flip sequence began (non-zero if retargeted mid-flip). */
  from: number;
  settled: boolean;
};
type Cell = { key: string; text: string; len: number; color: string; x: number; y: number; delay: number };
type Label = { text: string; x: number; right?: boolean };

export class SplitFlapBoard {
  private ctx: CanvasRenderingContext2D;
  private tiles = new Map<string, Tile>();
  private sprites = new Map<string, HTMLCanvasElement>();
  private em = 16;
  private tw = 12;
  private th = 22;
  private dpr = 1;
  private t0 = -1;
  private full = true;
  private labels: Label[] = [];
  private labelSize = 9;

  constructor(
    private canvas: HTMLCanvasElement,
    private own: Flight,
    private statusColor: string,
    private others: Flight[],
    private instant: boolean,
  ) {
    this.ctx = canvas.getContext("2d")!;
  }

  /** Fit to the canvas's CSS size. `pad` is the side margin. Keeps flips in progress. */
  resize(pad: number) {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.sprites.clear();
    const cells = this.layout(w, h, pad);

    const keep = new Set<string>();
    for (const cell of cells) {
      const chars = this.faces(cell);
      chars.forEach((face, i) => {
        const key = `${cell.key}:${i}`;
        keep.add(key);
        const x = cell.x + i * PITCH * this.em;
        const old = this.tiles.get(key);
        if (old) {
          old.x = x;
          old.y = cell.y;
        } else {
          const blank = { ch: " ", color: face.color };
          const tile: Tile = { x, y: cell.y, seq: [blank], start: 0, dur: 0, from: 0, settled: true };
          this.tiles.set(key, tile);
          this.retarget(tile, face, cell.delay + i * CHAR_STAGGER_MS);
        }
      });
    }
    for (const key of this.tiles.keys()) if (!keep.has(key)) this.tiles.delete(key);
    this.full = true;
  }

  /** Flip our own flight's status. */
  setStatus(text: string, color: string, now: number) {
    if (text === this.own.status) return;
    this.own = { ...this.own, status: text };
    this.statusColor = color;
    const at = this.t0 < 0 ? 0 : now - this.t0;
    for (let i = 0; ; i++) {
      const tile = this.tiles.get(`own-status:${i}`);
      if (!tile) break;
      this.retarget(tile, { ch: (text.toUpperCase()[i] ?? " "), color }, at + i * CHAR_STAGGER_MS, at);
    }
  }

  /** Redraw everything (e.g. once the web font is ready). */
  refresh() {
    this.sprites.clear();
    this.full = true;
  }

  draw(now: number) {
    if (this.t0 < 0) this.t0 = now;
    const t = now - this.t0;
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.full) {
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.drawLabels();
    }
    for (const tile of this.tiles.values()) {
      if (tile.settled && !this.full) continue;
      if (!this.full && t < tile.start) continue;
      this.drawTile(tile, t);
    }
    this.full = false;
  }

  // ---- layout -------------------------------------------------------------

  private layout(w: number, h: number, pad: number): Cell[] {
    const inner = w - 2 * pad;
    const cells: Cell[] = [];
    const tracking = 0.25;
    if (w < 640 && h > w) {
      // Phones: one big column. Our flight and its status on top, the other sections below.
      const len = 10;
      this.em = Math.min(MAX_EM, inner / (len * PITCH - (PITCH - TILE_W)));
      this.labelSize = Math.max(10, this.em * 0.25);
      this.labels = [
        { text: "Destination", x: pad },
        { text: `Flight ${this.own.flight}`, x: w - pad + this.labelSize * tracking, right: true },
      ];
      const row = (TILE_H + 0.2) * this.em;
      let y = this.labelSize + 0.35 * this.em;
      cells.push({ key: "own-dest", text: this.own.dest, len, color: LIT, x: pad, y, delay: 0 });
      y += row;
      cells.push({ key: "own-status", text: this.own.status, len, color: this.statusColor, x: pad, y, delay: COL_STAGGER_MS });
      y += row + 0.3 * this.em;
      for (let r = 0; r < this.others.length && y < h; r++, y += row) {
        cells.push({ key: `d${r}`, text: this.others[r].dest, len, color: DIM, x: pad, y, delay: 200 + r * ROW_STAGGER_MS });
      }
    } else {
      const cols = [
        { label: "Flight", len: 5 },
        { label: "Destination", len: 10 },
        { label: "Status", len: 9 },
      ];
      const chars = cols.reduce((n, c) => n + c.len, 0) * PITCH;
      // Fit the width, but never so tall that fewer than ~2.5 rows show (landscape phones).
      this.em = Math.min(MAX_EM, inner / (chars + 1), h / 5.2);
      this.labelSize = Math.max(9, this.em * 0.3);
      const gap = (inner - chars * this.em) / (cols.length - 1);
      let x = pad;
      const xs = cols.map((c) => {
        const at = x;
        x += c.len * PITCH * this.em + gap;
        return at;
      });
      this.labels = cols.map((c, i) => ({ text: c.label, x: xs[i] }));
      const row = (TILE_H + 0.6) * this.em;
      let y = this.labelSize + 0.6 * this.em;
      const addRow = (id: string, f: Flight, color: string, statusColor: string, delay: number) => {
        [f.flight, f.dest, f.status].forEach((text, c) =>
          cells.push({
            key: `${id}-${["flight", "dest", "status"][c]}`,
            text,
            len: cols[c].len,
            color: c === 2 ? statusColor : color,
            x: xs[c],
            y,
            delay: delay + c * COL_STAGGER_MS,
          }),
        );
        y += row;
      };
      addRow("own", this.own, LIT, this.statusColor, 0);
      for (let r = 0; r < this.others.length && y < h; r++) addRow(`r${r}`, this.others[r], DIM, DIM, 150 + r * ROW_STAGGER_MS);
    }
    this.tw = TILE_W * this.em;
    this.th = TILE_H * this.em;
    return cells;
  }

  private faces(cell: Cell): Face[] {
    return cell.text
      .toUpperCase()
      .padEnd(cell.len)
      .slice(0, cell.len)
      .split("")
      .map((ch) => ({ ch: CHARSET.includes(ch) ? ch : " ", color: cell.color }));
  }

  // ---- flips --------------------------------------------------------------

  private position(tile: Tile, t: number) {
    const last = tile.seq.length - 1;
    if (last <= 0 || tile.dur <= 0) return last;
    const p = Math.min(1, Math.max(0, (t - tile.start) / tile.dur));
    return tile.from + (last - tile.from) * Math.sin((p * Math.PI) / 2);
  }

  private retarget(tile: Tile, face: Face, start: number, now = start) {
    const u = this.position(tile, now);
    const k = Math.min(tile.seq.length - 1, Math.floor(u + 1e-6));
    const frac = Math.max(0, u - k);
    // Carry on from wherever the tile is, including halfway through a flip.
    const seq = [tile.seq[k]];
    if (frac > 0 && tile.seq[k + 1]) seq.push(tile.seq[k + 1]);
    const L = CHARSET.length;
    const ti = CHARSET.indexOf(face.ch);
    const ci = CHARSET.indexOf(seq[seq.length - 1].ch);
    const dist = (ti - ci + L) % L;
    if (this.instant) {
      Object.assign(tile, { seq: [face], start: 0, dur: 0, from: 0, settled: false });
      return;
    }
    // Same letter in a new colour still flips once.
    const recolour = dist === 0 && face.ch !== " " && seq[seq.length - 1].color !== face.color;
    const steps = recolour ? 1 : Math.min(dist, MAX_STEPS);
    for (let i = steps - 1; i >= 0; i--) seq.push({ ch: CHARSET[(ti - i + L) % L], color: face.color });
    // Mid-flip tiles must not pause for the stagger.
    const begin = frac > 0 ? now : start;
    Object.assign(tile, { seq, start: begin, dur: (seq.length - 1 - frac) * FLIP_MS, from: frac, settled: false });
  }

  // ---- drawing ------------------------------------------------------------

  private drawTile(tile: Tile, t: number) {
    const { ctx, tw, th } = this;
    const { x, y } = tile;
    const last = tile.seq.length - 1;
    const u = this.position(tile, t);
    const k = Math.min(last, Math.floor(u + 1e-6));
    const f = k >= last ? 0 : Math.max(0, u - k);
    // Clear a hair beyond the tile so antialiased edges never build up.
    ctx.clearRect(x - 1, y - 1, tw + 2, th + 2);
    const a = this.sprite(tile.seq[k]);
    if (f === 0) {
      ctx.drawImage(a, x, y, tw, th);
      if (k >= last && t >= tile.start + tile.dur) tile.settled = true;
      return;
    }
    const b = this.sprite(tile.seq[k + 1]);
    const half = th / 2;
    const sw = a.width;
    const sh = a.height / 2;
    ctx.drawImage(b, 0, 0, sw, sh, x, y, tw, half);
    ctx.drawImage(a, 0, sh, sw, sh, x, y + half, tw, half);
    // The falling leaf: old letter's top folds down, then the new letter's bottom lands.
    const scale = Math.abs(Math.cos(f * Math.PI));
    const lh = half * scale;
    if (f < 0.5) ctx.drawImage(a, 0, 0, sw, sh, x, y + half - lh, tw, lh);
    else ctx.drawImage(b, 0, sh, sw, sh, x, y + half, tw, lh);
    ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - scale)})`;
    ctx.fillRect(x, f < 0.5 ? y + half - lh : y + half, tw, lh);
  }

  private sprite({ ch, color }: Face) {
    const key = ch + color;
    const hit = this.sprites.get(key);
    if (hit) return hit;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(this.tw * this.dpr));
    c.height = Math.max(2, Math.ceil((this.th * this.dpr) / 2) * 2);
    const g = c.getContext("2d")!;
    g.scale(c.width / this.tw, c.height / this.th);
    const half = this.th / 2;
    const r = 0.09 * this.em;
    const top = g.createLinearGradient(0, 0, 0, half);
    top.addColorStop(0, "#0b0b0d");
    top.addColorStop(1, "#070708");
    const bottom = g.createLinearGradient(0, half, 0, this.th);
    bottom.addColorStop(0, "#050506");
    bottom.addColorStop(1, "#080809");
    g.beginPath();
    g.moveTo(r, 0);
    g.arcTo(this.tw, 0, this.tw, this.th, r);
    g.arcTo(this.tw, this.th, 0, this.th, r);
    g.arcTo(0, this.th, 0, 0, r);
    g.arcTo(0, 0, this.tw, 0, r);
    g.closePath();
    g.clip();
    g.fillStyle = top;
    g.fillRect(0, 0, this.tw, half);
    g.fillStyle = bottom;
    g.fillRect(0, half, this.tw, half);
    if (ch !== " ") {
      g.fillStyle = color;
      g.font = `500 ${this.em * GLYPH}px ${this.family()}`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      // Centre on cap height (0.71em in Geist Mono) so every letter shares a baseline.
      g.fillText(ch, this.tw / 2, half + this.em * GLYPH * 0.355);
    }
    g.fillStyle = "rgba(0,0,0,0.85)";
    g.fillRect(0, half - 0.5, this.tw, 1);
    this.sprites.set(key, c);
    return c;
  }

  private drawLabels() {
    const { ctx } = this;
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.font = `400 ${this.labelSize}px ${this.family()}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    const advance = this.labelSize * 0.85; // monospace 0.6em + 0.25em tracking
    for (const { text, x, right } of this.labels) {
      const chars = text.toUpperCase().split("");
      const x0 = right ? x - chars.length * advance : x;
      chars.forEach((ch, i) => ctx.fillText(ch, x0 + i * advance, 1));
    }
  }

  private fam = "";
  private family() {
    return (this.fam ||= getComputedStyle(this.canvas).fontFamily || "monospace");
  }
}
