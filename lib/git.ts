// The branch and the working tree. Always in the background: pi draws the footer on every frame.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Git } from "./bar.ts";

const run = promisify(execFile);

async function git(cwd: string, ...args: string[]): Promise<string> {
  const { stdout } = await run("git", ["--no-optional-locks", "-C", cwd, ...args], { timeout: 10_000, maxBuffer: 1 << 26 });
  return stdout.trimEnd();
}

export function parseStatus(text: string): Git {
  const g: Git = { branch: "", staged: 0, modified: 0, untracked: 0, conflicts: 0, ahead: 0, behind: 0, stashes: 0 };
  for (const line of text.split("\n")) {
    if (line.startsWith("# branch.head ")) g.branch = line.slice(14);
    else if (line.startsWith("# branch.ab ")) {
      const m = /\+(\d+) -(\d+)/.exec(line);
      if (m) [g.ahead, g.behind] = [Number(m[1]), Number(m[2])];
    } else if (line.startsWith("? ")) g.untracked++;
    else if (line.startsWith("u ")) g.conflicts++;
    else if (/^[12] /.test(line)) {
      if (line[2] !== ".") g.staged++;
      if (line[3] !== ".") g.modified++;
    }
  }
  if (g.branch === "(detached)") g.branch = "";
  return g;
}

/** Null outside a repository. */
export async function readGit(cwd: string): Promise<Git | null> {
  // `git -C ""` silently reads the current directory
  if (!cwd) return null;
  try {
    // No work tree in a bare repository or in .git itself: there is a branch, but no status
    const state = parseStatus(await git(cwd, "status", "--porcelain=v2", "--branch").catch(() => ""));
    state.branch ||= await git(cwd, "symbolic-ref", "--short", "HEAD").catch(() => "");
    state.branch ||= await git(cwd, "rev-parse", "--short", "HEAD");
    // Not `status --show-stash`: git before 2.35 leaves it out of porcelain v2 without a word
    state.stashes = Number(await git(cwd, "rev-list", "--walk-reflogs", "--count", "refs/stash").catch(() => 0)) || 0;
    return state;
  } catch {
    return null;
  }
}
