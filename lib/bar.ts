// The tiles, their colours and the layout: a port of nocap's lib/core.sh, which measures with
// pi-tui because pi ends the session on a footer line wider than the terminal.
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import type { Config } from "./config.ts";
import * as icons from "./icons.ts";
import type { Palette } from "./palette.ts";

/** A tile at this rank or above never drops. */
export const RANK_FLOOR = 90;
const NAME_MIN = 12; // cells a shortened name keeps, the ellipsis included
const PLAIN_BELOW = 63; // icons=auto: the width of a phone client
const DOTS = "\u2026";

export type Side = "left" | "right";

export interface Git {
  branch: string;
  staged: number;
  modified: number;
  untracked: number;
  ahead: number;
  behind: number;
  stashes: number;
}

/** What a segment can read. Undefined, "" or null: not known, so draw nothing or a skeleton. */
export interface Data {
  env: NodeJS.ProcessEnv;
  /** Epoch milliseconds. */
  now: number;
  cwd: string;
  sessionId: string;
  sessionName: string;
  git: Git | null;
  provider: string;
  model: string;
  /** pi's thinking level, "" for a model that does not reason. */
  effort: string;
  ctxPct: number | null;
  /** A response has arrived in this session. */
  answered: boolean;
  /** The provider has reported cached tokens in this session. */
  cached: boolean;
  /** Share of the last prompt read from cache, 0 to 1. */
  cacheHit: number | undefined;
  /** When the cached prefix goes cold, epoch milliseconds; undefined when pi has no lifetime for the model. */
  cacheExp: number | undefined;
  tokIn: number;
  tokOut: number;
  /** USD at list price: pi's estimates, not the invoice. */
  cost: number;
  daily: number | undefined;
  statuses: ReadonlyMap<string, string>;
}

interface Tile {
  rank: number;
  side: Side;
  text: string;
  name?: string;
  lead?: string;
}

const ESC = /\x1b\[[0-9;]*m/g;
const graphemes = new Intl.Segmenter();

/** The start of a name in at most `cells` cells, the ellipsis included. */
function cut(name: string, cells: number): string {
  const parts = Array.from(graphemes.segment(name), (g) => g.segment);
  while (parts.length && visibleWidth(parts.join("")) > cells - 1) parts.pop();
  return parts.join("") + DOTS;
}

export class Bar {
  readonly RST = "\x1b[0m";
  readonly BOLD = "\x1b[1m";
  readonly NOBOLD = "\x1b[22m";
  readonly ITAL = "\x1b[3m";
  readonly NOITAL = "\x1b[23m";
  /** The bar's own background escape. */
  readonly BG: string;
  readonly config: Config;
  readonly data: Data;
  readonly plain: boolean;
  readonly icons: icons.Icons;
  /** Status keys that a segment already shows. */
  claimed = new Set<string>();
  tiles: Tile[] = [];
  private palette: Palette;
  private barColour: string;

  constructor(config: Config, palette: Palette, data: Data, width: number) {
    this.config = config;
    this.palette = palette;
    this.data = data;
    this.plain = config.icons === "auto" ? width < PLAIN_BELOW : config.icons === "plain";
    this.icons = this.plain ? icons.plain : icons.nerd;
    // on_accent as in nocap, so the two bars match. A palette with a `bar` means it.
    this.barColour = config.colours.bar || (palette.hasBar ? "bg_sunk" : "on_accent");
    this.BG = this.bg(this.barColour);
  }

  // A hue or role name, or #rrggbb. Anything else gets the terminal's default colour.
  private escape(mode: 38 | 48, name: string): string {
    const hex = /^#[0-9a-f]{6}$/i.test(name) ? name : this.palette.get(name);
    if (!hex) return `\x1b[${mode + 1}m`;
    const n = parseInt(hex.slice(1), 16);
    return `\x1b[${mode};2;${n >> 16};${(n >> 8) & 255};${n & 255}m`;
  }
  fg(name: string): string {
    return this.escape(38, name);
  }
  bg(name: string): string {
    return this.escape(48, name);
  }

  /** Coloured text on the bar: " ICON TEXT ". */
  tile(rank: number, side: Side, colour: string, icon: string, text: string, bold = false): void {
    const lead = icon ? `${icon} ` : "";
    this.tileRaw(rank, side, `${this.BG}${this.fg(colour)}${bold ? this.BOLD : ""} ${lead}${text} ${this.RST}`);
  }

  /** A block: `colour` is the fill, the bar colour is the text. */
  tileFill(rank: number, side: Side, colour: string, text: string): void {
    this.tileRaw(rank, side, `${this.bg(colour)}${this.fg(this.barColour)}${this.BOLD} ${text} ${this.RST}`);
  }

  /** A finished string, for mixed styles: one space of padding at each end, and RST last. */
  tileRaw(rank: number, side: Side, text: string): void {
    this.tiles.push({ rank, side, text });
  }

  /** A muted placeholder in the shape of a reading that is about to arrive. */
  skeleton(rank: number, icon: string): void {
    this.tile(rank, "right", "fg_faint", icon, "--%");
  }

  /**
   * The left tile just made may be shortened: `name` loses its end. `lead` is the path right
   * before it, as styled in the tile; it loses its first folders.
   */
  shrinks(name: string, lead = ""): void {
    const last = this.tiles.at(-1);
    if (last && name) Object.assign(last, { name, lead });
  }

  /** Another extension's ctx.ui.setStatus text, without its colours; "" when it has none. */
  status(key: string): string {
    return (this.data.statuses.get(key) ?? "").replace(ESC, "").trim();
  }

  // Two plain tiles side by side share one space; next to a fill it stays two, as the fill's
  // padding sits inside its colour.
  private join(texts: string[]): string {
    let out = "";
    let afterPlain = false;
    for (const text of texts) {
      out += afterPlain && text.startsWith(this.BG) ? text.replace(" ", "") : text;
      const body = text.endsWith(this.RST) ? text.slice(0, -this.RST.length) : text;
      afterPlain = body.split(this.RST).at(-1)!.startsWith(this.BG);
    }
    return out;
  }

  private shrink(tiles: Tile[], width: number, min: number): string {
    const now = tiles.map((t) => t.text);
    let over = visibleWidth(this.join(now)) - width;
    const order = tiles.map((_, i) => i).sort((a, b) => tiles[a]!.rank - tiles[b]!.rank);
    for (const i of order) {
      const { name, lead = "" } = tiles[i]!;
      if (over <= 0 || !name) continue;
      const text = now[i]!;
      const at = text.lastIndexOf(name);
      const head = text.slice(0, at - lead.length);
      let path = lead;
      let rest = lead;
      while (over > 0 && rest.includes("/")) {
        rest = rest.slice(rest.indexOf("/") + 1);
        const saved = visibleWidth(path) - visibleWidth(`${DOTS}/${rest}`);
        if (saved <= 0) continue;
        path = `${DOTS}/${rest}`;
        over -= saved;
      }
      let short = name;
      const len = visibleWidth(name);
      if (over > 0 && len > min) {
        short = cut(name, Math.max(len - over, min));
        over -= len - visibleWidth(short);
      }
      now[i] = head + path + short + text.slice(at + name.length);
    }
    return this.join(now);
  }

  // Shorter names first, then whole tiles by rank, and with only tiles that never drop left,
  // names shorter than NAME_MIN.
  private fitLeft(tiles: Tile[], width: number): string {
    let kept = tiles;
    let out = this.shrink(kept, width, NAME_MIN);
    for (const rank of ranks(tiles)) {
      if (visibleWidth(out) <= width || rank >= RANK_FLOOR) break;
      kept = kept.filter((t) => t.rank !== rank);
      out = this.shrink(kept, width, NAME_MIN);
    }
    return visibleWidth(out) <= width ? out : this.shrink(kept, width, 2);
  }

  /** The finished rows, each exactly `width` cells. */
  rows(width: number): string[] {
    const { wrap, narrowCols } = this.config;
    const stacked = wrap === "stack" && width < narrowCols;
    const lefts = this.tiles.filter((t) => t.side === "left");
    let kept = this.tiles.filter((t) => t.side === "right");
    const textOf = (tiles: Tile[]) => this.join(tiles.map((t) => t.text));

    let left = textOf(lefts);
    if (stacked && visibleWidth(left) > width) left = this.fitLeft(lefts, width);

    let right = textOf(kept);
    if (wrap !== "truncate") {
      const budget = stacked ? width : width - visibleWidth(left) - 1;
      for (const rank of ranks(kept)) {
        if (visibleWidth(right) <= budget || rank >= RANK_FLOOR) break;
        kept = kept.filter((t) => t.rank !== rank);
        right = textOf(kept);
      }
      // The left gives way last, once only tiles that never drop are beside it.
      if (visibleWidth(right) > budget && !stacked) left = this.fitLeft(lefts, width - visibleWidth(right) - 1);
    }

    const pad = (n: number) => (n > 0 ? `${this.BG}${" ".repeat(n)}${this.RST}` : "");
    const rows = stacked
      ? [left && left + pad(width - visibleWidth(left)), right && pad(width - visibleWidth(right)) + right]
      : [left + pad(Math.max(1, width - visibleWidth(left) - visibleWidth(right))) + right];
    return rows.filter(Boolean).map((row) => {
      if (visibleWidth(row) <= width) return row;
      const short = truncateToWidth(row, width, "") + this.RST;
      // One cell short when the cut falls inside a wide character
      return short + pad(width - visibleWidth(short));
    });
  }
}

const ranks = (tiles: Tile[]) => [...new Set(tiles.map((t) => t.rank))].sort((a, b) => a - b);
