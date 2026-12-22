// A directory shortened to the shortest unique prefix per level, as powerlevel10k does it.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function folders(parent: string): string[] {
  try {
    return readdirSync(parent, { withFileTypes: true })
      .filter((e) => e.isDirectory() || (e.isSymbolicLink() && isDir(join(parent, e.name))))
      .map((e) => e.name);
  } catch {
    return [];
  }
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

export interface Part {
  text: string;
  /** whole: an anchor or the last folder. short: cut to a prefix. */
  kind: "whole" | "short" | "normal";
}

/** The first part is ~ or the top folder. Folders that hold an anchor file stay whole. */
export function shortenDir(cwd: string, home: string, anchors: string[]): Part[] {
  if (cwd === home) return [{ text: "~", kind: "whole" }];
  const inHome = home !== "" && cwd.startsWith(`${home}/`);
  const names = cwd.slice(inHome ? home.length : 0).split("/").filter(Boolean);
  let parent = inHome ? home : `/${names.shift() ?? ""}`;
  const parts: Part[] = [{ text: inHome ? "~" : parent, kind: "whole" }];
  names.forEach((name, i) => {
    const path = join(parent, name);
    if (i === names.length - 1 || anchors.some((f) => existsSync(join(path, f)))) {
      parts.push({ text: name, kind: "whole" });
    } else {
      const siblings = folders(parent);
      // A dot folder is never cut to the bare dot
      let n = /^\.*/.exec(name)![0].length + 1;
      while (n < name.length && siblings.filter((s) => s.startsWith(name.slice(0, n))).length !== 1) n++;
      parts.push(n < name.length ? { text: name.slice(0, n), kind: "short" } : { text: name, kind: "normal" });
    }
    parent = path;
  });
  return parts;
}
