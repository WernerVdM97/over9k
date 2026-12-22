// Hue and role names to hex: built-in Catppuccin Mocha, then an optional palette file on top.
// The names, the fallbacks and the file format are nocap's (its lib/palette.sh).
// Theme-specific names (mauve, nord8) are input only, so a segment can never depend on one.
import { readFileSync } from "node:fs";

const MOCHA: Record<string, string> = {
  rosewater: "#f5e0dc", flamingo: "#f2cdcd", pink: "#f5c2e7", mauve: "#cba6f7", red: "#f38ba8",
  maroon: "#eba0ac", peach: "#fab387", yellow: "#f9e2af", green: "#a6e3a1", teal: "#94e2d5",
  sky: "#89dceb", sapphire: "#74c7ec", blue: "#89b4fa", lavender: "#b4befe", text: "#cdd6f4",
  subtext1: "#bac2de", subtext0: "#a6adc8", overlay2: "#9399b2", overlay1: "#7f849c",
  overlay0: "#6c7086", surface2: "#585b70", surface1: "#45475a", surface0: "#313244",
  base: "#1e1e2e", mantle: "#181825", crust: "#11111b",
};

// Hue or role -> the Catppuccin name behind it, or a fixed hex where Catppuccin has none.
const FROM: Record<string, string> = {
  red: "red", coral: "flamingo", orange: "peach", amber: "#facb97", yellow: "yellow", lime: "#d8e29d",
  green: "green", teal: "teal", cyan: "sky", sky: "sapphire", blue: "blue", indigo: "lavender",
  purple: "mauve", magenta: "#e4b3ee", pink: "pink", rose: "maroon",
  bg_sunk: "mantle", bg: "base", surface_1: "surface0", surface_2: "surface1", surface_3: "surface2",
  border: "overlay0", fg: "text", fg_dim: "subtext0", fg_mute: "overlay1", fg_faint: "overlay0",
  on_accent: "crust", accent: "peach", ok: "green", warn: "yellow", error: "red", info: "sapphire",
  muted: "overlay1",
};

// Any of these in a file says its `sky` is Catppuccin's sky, not our sky hue.
const CATPPUCCIN_ONLY = new Set([...Object.keys(MOCHA), "bar"].filter((n) => !(n in FROM)));

const LINE = /^\s*([A-Za-z]\w*)\s*=\s*["']?(#[0-9A-Fa-f]{6})["']?\s*(?:#.*)?$/;

export interface Palette {
  /** The file read, or "built-in". */
  source: string;
  /** The file names a bar colour of its own. */
  hasBar: boolean;
  get(name: string): string | undefined;
}

export function isColourName(name: string): boolean {
  return Object.hasOwn(FROM, name);
}

export function parsePalette(text: string, source = "built-in"): Palette {
  const pairs = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (m) pairs.set(m[1]!.toLowerCase(), m[2]!.toLowerCase());
  }
  const catppuccin = [...pairs.keys()].some((n) => CATPPUCCIN_ONLY.has(n));
  const theirs: Record<string, string> = { ...MOCHA };
  const ours: Record<string, string> = {};
  for (const [name, hex] of pairs) {
    const isTheirs = (name in MOCHA || name === "bar") && !(name === "sky" && !catppuccin);
    (isTheirs ? theirs : ours)[name] = hex;
  }
  return {
    source,
    hasBar: pairs.has("bar"),
    get(name) {
      if (!isColourName(name)) return undefined;
      if (ours[name]) return ours[name];
      const from = name === "bg_sunk" && theirs.bar ? "bar" : FROM[name]!;
      return from.startsWith("#") ? from : theirs[from];
    },
  };
}

export function loadPalette(file: string): Palette {
  if (!file) return parsePalette("");
  try {
    return parsePalette(readFileSync(file, "utf8"), file);
  } catch {
    return parsePalette("");
  }
}
