// A segment is a file `<name>.ts` whose default export draws tiles on the bar. Bundled ones first,
// then provider segments (installed by other tools), then the user's; a later file with the same
// name wins.
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Bar } from "./bar.ts";
import type { Config } from "./config.ts";
import * as cache from "../segments/cache.ts";
import * as cost from "../segments/cost.ts";
import * as ctx from "../segments/ctx.ts";
import * as daily from "../segments/daily.ts";
import * as dir from "../segments/dir.ts";
import * as git from "../segments/git.ts";
import * as lens from "../segments/lens.ts";
import * as model from "../segments/model.ts";
import * as session from "../segments/session.ts";
import * as status from "../segments/status.ts";
import * as tokens from "../segments/tokens.ts";

export interface Segment {
  default: (bar: Bar) => void;
  /** Status keys of other extensions that this segment shows in its own way. */
  claims?: readonly string[];
}

export class Segments {
  private known = new Map<string, Segment>(
    Object.entries({ cache, cost, ctx, daily, dir, git, lens, model, session, status, tokens }),
  );
  /** Names that came from the provider and user folders. */
  extra: string[] = [];
  /** Why a file or a segment is not on the bar, by file or name. */
  problems = new Map<string, string>();

  /** Adds the segments in `folders`. A file that does not load is skipped, never fatal. */
  async load(folders: string[]): Promise<void> {
    for (const folder of folders) {
      const files = await readdir(folder).catch(() => []);
      for (const file of files.sort()) {
        const name = /^([\w-]+)\.(?:ts|js|mjs)$/.exec(file)?.[1]?.replaceAll("-", "_");
        if (!name) continue;
        const path = join(folder, file);
        try {
          // The time in the URL makes /reload read an edited file again
          const url = `${pathToFileURL(path).href}?v=${(await stat(path)).mtimeMs}`;
          const module = (await import(url)) as Segment;
          if (typeof module.default !== "function") throw new Error("has no default export function");
          this.known.set(name, module);
          if (!this.extra.includes(name)) this.extra.push(name);
        } catch (error) {
          this.problems.set(path, String(error));
        }
      }
    }
  }

  /**
   * Draws the listed segments in order. With neither `left` nor `right` in the config, provider
   * and user segments that are not listed follow them.
   */
  draw(bar: Bar, config: Config): void {
    const names = new Set([...config.left, ...config.right, ...(config.listsSet ? [] : this.extra)]);
    const listed = [...names].flatMap((name) => {
      const segment = this.known.get(name);
      return segment ? [{ name, segment }] : [];
    });
    bar.claimed = new Set(listed.flatMap(({ segment }) => segment.claims ?? []));
    for (const { name, segment } of listed) {
      const before = bar.tiles.length;
      try {
        segment.default(bar);
      } catch (error) {
        bar.tiles.length = before;
        this.problems.set(name, String(error));
      }
    }
  }
}
