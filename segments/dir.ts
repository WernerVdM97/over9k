import type { Bar } from "../lib/bar.ts";
import { type Part, shortenDir } from "../lib/dir.ts";

let last: { key: string; parts: Part[] } | undefined;

// The shortened working directory. Anchored folders and the last one are bold.
export default function dir(bar: Bar): void {
  const { cwd, env } = bar.data;
  if (!cwd) return;
  const { anchorFiles, colours } = bar.config;
  const key = `${cwd}\n${anchorFiles.join(" ")}`;
  // Reads every folder on the path, so not on every frame
  if (last?.key !== key) last = { key, parts: shortenDir(cwd, env.HOME ?? "", anchorFiles) };
  const styled = last.parts.map((p) => {
    if (p.kind === "whole") return `${bar.BOLD}${p.text}${bar.NOBOLD}`;
    return p.kind === "short" ? `${bar.fg(colours.dir_short!)}${p.text}${bar.fg("purple")}` : p.text;
  });
  const path = styled.join("/");
  bar.tile(90, "left", "purple", `${bar.BOLD}${bar.icons.folder}${bar.NOBOLD}`, path);
  // Home and the top folder have no path to lose
  if (last.parts.length > 1) {
    const name = last.parts.at(-1)!.text;
    bar.shrinks(name, path.slice(0, path.lastIndexOf(name)));
  }
}
