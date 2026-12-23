// The config and the palette, read again when a file changes, so `huemax set` recolours a running bar.
import { statSync } from "node:fs";
import { type Config, configFile, loadConfig, paletteFile } from "./config.ts";
import { loadPalette, type Palette } from "./palette.ts";

const EVERY_MS = 1000;

function stamp(file: string): string {
  try {
    const { ino, size, mtimeMs } = statSync(file);
    return `${file} ${ino} ${size} ${mtimeMs}`;
  } catch {
    return "";
  }
}

export class Settings {
  config!: Config;
  palette!: Palette;
  private env: NodeJS.ProcessEnv;
  private checked = -Infinity;
  private configStamp: string | undefined;
  private paletteStamp: string | undefined;

  constructor(env: NodeJS.ProcessEnv) {
    this.env = env;
    this.refresh(0);
  }

  /** There is a config file. */
  get found(): boolean {
    return this.configStamp !== "";
  }

  refresh(now: number): void {
    if (now - this.checked < EVERY_MS) return;
    this.checked = now;
    const config = stamp(configFile(this.env));
    if (config !== this.configStamp) {
      this.configStamp = config;
      this.config = loadConfig(this.env);
    }
    const file = paletteFile(this.env, this.config);
    // With the name, as every missing file has the same stamp
    const palette = `${file} ${stamp(file)}`;
    if (palette !== this.paletteStamp) {
      this.paletteStamp = palette;
      this.palette = loadPalette(file);
    }
  }
}
