# Segments

Every tile in the bar comes from a segment: a file whose default export draws on the bar. The bundled ones live in `segments/`. Yours go in `~/.config/over9k/segments/<name>.ts` (or `.js`, `.mjs`).

## The bundled segments

| Segment | Side | Rank | Shows |
| --- | --- | --- | --- |
| `dir` | left | 90 | the directory, each folder cut to its shortest unique prefix |
| `session` | left | 65 | the session's name, when it has one |
| `git` | left | 70 | branch, behind, ahead, stashes, conflicts, staged, modified, untracked |
| `lens` | right | 40 | pi-lens: running language servers, red when one failed |
| `status` | right | 10 | statuses of other extensions that no segment claims, three at most |
| `ctx` | right | 90 | context used |
| `model` | right | 90 | the model, with an icon and colour for its vendor, and the thinking level |
| `cache` | right | 45 | share of the last prompt read from cache; the time until it goes cold, or a snowflake, for models pi knows a lifetime for |
| `tokens` | right | 70 | tokens sent, cache reads included, and received |
| `cost` | right | 80 | this session's cost |
| `daily` | right | 85 | today's cost, over every session logged on this machine |

A narrow terminal drops the lowest rank first. A rank of 90 or more never drops. Tiles on the left drop only when the left group is still too wide after its names are shortened.

## Where segments load from

1. Bundled: `segments/*.ts` in the over9k folder.
2. Provider segments, installed by other tools: `${XDG_DATA_HOME:-~/.local/share}/over9k/segments/`.
3. User segments: `${XDG_CONFIG_HOME:-~/.config}/over9k/segments/`.

Later files win: a user file called `git.ts` replaces the bundled one. The file name decides the segment name (`my-host.ts` is `my_host`). A file that does not load, or a segment that throws, is skipped and never breaks the bar; `/over9k doctor` says why. `/reload` reads edited files again.

A segment runs when its name is in `left` or `right` ([configuration.md](configuration.md)). With neither key set, provider and user segments that are not listed run after the listed ones.

## Writing one

```ts
// ~/.config/over9k/segments/load.ts
import { loadavg } from "node:os";
import type { Bar } from "../../../.local/share/over9k/current/lib/bar.ts";

export default function (bar: Bar): void {
  const load = loadavg()[0]!;
  if (load > 4) bar.tile(15, "right", "red", "", load.toFixed(1));
}
```

The `import type` is optional: it only helps your editor.

| Call | Draws |
| --- | --- |
| `bar.tile(rank, side, colour, icon, text, bold?)` | coloured text on the bar |
| `bar.tileFill(rank, side, colour, text)` | a block: `colour` is the fill, the bar colour is the text |
| `bar.tileRaw(rank, side, string)` | a finished string, for mixed styles: pad each end with one space and end with `bar.RST` |
| `bar.shrinks(name, lead?)` | right after a left tile: `name` may be shortened with `…` before a tile drops |
| `bar.skeleton(rank, icon)` | a muted placeholder for a reading that is about to arrive |

- `side` is `"left"` or `"right"`. A colour is a hue or role name, or `#rrggbb`; prefer names in anything you share, so a theme recolours it.
- For mixed styles: `bar.fg(colour)`, `bar.bg(colour)`, `bar.BG` (the bar's own background), `bar.BOLD`, `bar.NOBOLD`, `bar.ITAL`, `bar.NOITAL`, `bar.RST`.
- `bar.icons` holds the bundled glyphs. `bar.plain` says plain icons are in use; branch on it for your own.
- `bar.data` holds what over9k knows: directory, session, git, model, context, cache, tokens and costs. The list, with what an empty value means, is `Data` in [`lib/bar.ts`](../lib/bar.ts).
- `bar.data.env` is pi's environment. A script that starts pi can export a variable and a segment of yours can show it.
- `bar.status(key)` is what another extension set with `ctx.ui.setStatus`. Export `claims = ["key"]` to keep it out of the `status` segment.

Keep a segment fast: it runs on every redraw, many times a second while you type. Never start a process or wait in it.
