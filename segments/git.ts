import type { Bar } from "../lib/bar.ts";

export default function git(bar: Bar): void {
  const g = bar.data.git;
  if (!g) return;
  const { icons, config } = bar;
  const c = (name: string) => bar.fg(config.colours[`git_${name}`]!);
  let out = `${bar.BG}${c("clean")} ${icons.branch} ${bar.ITAL}${g.branch}${bar.NOITAL}`;
  const add = (n: number, colour: string, icon: string) => {
    if (n > 0) out += ` ${c(colour)}${icon} ${n}`;
  };
  add(g.behind, "clean", icons.behind);
  add(g.ahead, "ahead", icons.ahead);
  add(g.stashes, "stash", icons.stash);
  add(g.conflicts, "conflict", icons.conflict);
  add(g.staged, "staged", icons.staged);
  add(g.modified, "modified", icons.modified);
  add(g.untracked, "untracked", icons.untracked);
  bar.tileRaw(70, "left", `${out} ${bar.RST}`);
  bar.shrinks(g.branch);
}
