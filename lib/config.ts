// ~/.config/over9k/over9k.conf: KEY=value lines, parsed and never run. nocap's format and keys.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { isColourName } from "./palette.ts";

export interface Config {
  left: string[];
  right: string[];
  /** `left` or `right` was set: the lists are taken exactly. */
  listsSet: boolean;
  wrap: "stack" | "shed" | "truncate";
  narrowCols: number;
  icons: "auto" | "nerd" | "plain";
  palette: string;
  day: "local" | "utc";
  anchorFiles: string[];
  colours: Record<string, string>;
  /** Keys no one reads, for the doctor. */
  unknown: string[];
}

type Env = NodeJS.ProcessEnv;

// A relative XDG path is invalid by the spec, so it is ignored.
function xdg(env: Env, name: string, fallback: string): string {
  const dir = env[name];
  return dir && isAbsolute(dir) ? dir : join(env.HOME || homedir(), fallback);
}
export const configDir = (env: Env) => join(xdg(env, "XDG_CONFIG_HOME", ".config"), "over9k");
export const dataDir = (env: Env) => join(xdg(env, "XDG_DATA_HOME", ".local/share"), "over9k");
export const configFile = (env: Env) => env.OVER9K_CONFIG || join(configDir(env), "over9k.conf");

/** The palette file to read: OVER9K_PALETTE, the config's, huemax's current theme, or none. */
export function paletteFile(env: Env, config: Config): string {
  const named = env.OVER9K_PALETTE || config.palette;
  if (named) return named.replace(/^~(?=\/)/, env.HOME || homedir());
  const huemax = join(xdg(env, "XDG_STATE_HOME", ".local/state"), "huemax/current/palette.env");
  return existsSync(huemax) ? huemax : "";
}

function defaults(): Config {
  return {
    left: ["dir", "session", "git"],
    right: ["lens", "status", "ctx", "model", "cache", "tokens", "cost", "daily"],
    listsSet: false,
    wrap: "stack",
    narrowCols: 80,
    icons: "auto",
    palette: "",
    day: "local",
    anchorFiles: [".git", ".ruby-version", ".shorten_folder_marker", "package.json"],
    colours: {
      bar: "on_accent",
      dir_short: "fg_mute",
      git_clean: "ok",
      git_conflict: "error",
      git_staged: "ok",
      git_modified: "warn",
      git_untracked: "info",
      git_ahead: "orange",
      git_stash: "blue",
    },
    unknown: [],
  };
}

const names = (value: string) => value.split(/[\s,]+/).filter((n) => /^\w+$/.test(n));

export function parseConfig(text: string): Config {
  const c = defaults();
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const eq = line.indexOf("=");
    const key = line.slice(0, Math.max(eq, 0)).trim().toLowerCase();
    const value = line.slice(eq + 1).trim();
    if (!/^\w+$/.test(key)) continue;
    const colour = key.startsWith("color_") ? key.slice(6) : "";
    if (key === "left" || key === "right") {
      c[key] = names(value);
      c.listsSet = true;
    } else if (key === "wrap") {
      if (value === "stack" || value === "shed" || value === "truncate") c.wrap = value;
    } else if (key === "narrow_cols") {
      if (/^\d{1,4}$/.test(value)) c.narrowCols = Number(value);
    } else if (key === "icons") {
      if (value === "auto" || value === "nerd" || value === "plain") c.icons = value;
    } else if (key === "palette") {
      c.palette = value;
    } else if (key === "day") {
      if (value === "local" || value === "utc") c.day = value;
    } else if (key === "anchor_files") {
      if (/^[\w. -]*$/.test(value)) c.anchorFiles = value.split(/ +/).filter(Boolean);
    } else if (colour && Object.hasOwn(c.colours, colour)) {
      if (/^#[0-9a-f]{6}$/i.test(value) || isColourName(value)) c.colours[colour] = value;
    } else {
      c.unknown.push(key);
    }
  }
  return c;
}

export function loadConfig(env: Env): Config {
  try {
    return parseConfig(readFileSync(configFile(env), "utf8"));
  } catch {
    return defaults();
  }
}
