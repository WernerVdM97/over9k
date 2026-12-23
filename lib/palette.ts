// Hue and role names to hex: built-in Catppuccin Mocha, then an optional palette file on top.
// The names, the fallbacks and the file format are nocap's (its lib/palette.sh).
// Other palettes' names (mauve, nord8) are huemax's to translate, not ours.
import { readFileSync } from "node:fs";

// Catppuccin Mocha as huemax resolves it
const BUILTIN: Record<string, string> = {
  red: "#f38ba8", coral: "#f2cdcd", orange: "#fab387", amber: "#facb97", yellow: "#f9e2af", lime: "#d8e29d",
  green: "#a6e3a1", teal: "#94e2d5", cyan: "#89dceb", sky: "#74c7ec", blue: "#89b4fa", indigo: "#b4befe",
  purple: "#cba6f7", magenta: "#e4b3ee", pink: "#f5c2e7", rose: "#eba0ac",
  bg_sunk: "#181825", bg: "#1e1e2e", surface_1: "#313244", surface_2: "#45475a", surface_3: "#585b70",
  border: "#6c7086", fg: "#cdd6f4", fg_dim: "#a6adc8", fg_mute: "#7f849c", fg_faint: "#6c7086",
  on_accent: "#11111b", accent: "#fab387", ok: "#a6e3a1", warn: "#f9e2af", error: "#f38ba8", info: "#74c7ec",
  muted: "#7f849c",
};

// What a role takes from the file when the file has no value for the role itself, as in huemax
const FOLLOWS: Record<string, string> = {
  accent: "orange", ok: "green", warn: "yellow", error: "red", info: "cyan", muted: "fg_mute", on_accent: "bg_sunk",
};

const HUEMAX_DOCS = "https://github.com/WernerVdM97/hue-maxxing/blob/main/docs/themes.md#palettes-from-elsewhere";
const LINE = /^\s*([A-Za-z]\w*)\s*=\s*["']?(#[0-9A-Fa-f]{6})["']?\s*(?:#.*)?$/;

export interface Palette {
  /** The file in use, or "built-in". */
  source: string;
  /** The file's colour names that are not ours, for the doctor. */
  unknown: string[];
  /** Why the file is not used, for the doctor; "" when it is, or when there is none. */
  problem: string;
  get(name: string): string | undefined;
}

export function isColourName(name: string): boolean {
  return Object.hasOwn(BUILTIN, name);
}

function palette(pairs: Map<string, string>, source: string, problem = ""): Palette {
  return {
    source,
    problem,
    unknown: [...pairs.keys()].filter((name) => !isColourName(name)),
    get: (name) => (isColourName(name) ? (pairs.get(name) ?? pairs.get(FOLLOWS[name] ?? "") ?? BUILTIN[name]) : undefined),
  };
}

const builtIn = (problem = "") => palette(new Map(), "built-in", problem);

export function parsePalette(text: string, source = "built-in"): Palette {
  const pairs = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (m) pairs.set(m[1]!.toLowerCase(), m[2]!.toLowerCase());
  }
  // A whole palette in Catppuccin's names, by huemax's rule. It is left alone: red, green or sky from
  // it on our built-in greys would be neither theme.
  const has = (...names: string[]) => names.every((name) => pairs.has(name));
  if (has("base", "text") && !has("bg", "fg")) {
    return builtIn(`${source}: has Catppuccin's colour names; huemax reads those, make it a theme: ${HUEMAX_DOCS}`);
  }
  return palette(pairs, source);
}

export function loadPalette(file: string): Palette {
  if (!file) return builtIn();
  try {
    return parsePalette(readFileSync(file, "utf8"), file);
  } catch {
    return builtIn(`${file}: cannot be read`);
  }
}
